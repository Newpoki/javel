import {
  createAccountantMocks,
  mockAccount,
  mockGuest,
  mockHolder,
} from '@javel/accountant-data/mocks';
import type { Transaction, TransactionBody } from '@javel/accountant-utils';
import authFr from '@javel/auth-feature/i18n/fr.json';
import { MockEventSource } from '@javel/shared-data/mocks';
import { toast } from '@javel/shared-ui/components/sonner';
import { act, screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { setupServer } from 'msw/node';

import fr from '../i18n/fr.json';
import { renderAccountantAt } from '../testing.tsx';

const server = setupServer();

beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
});
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 20, 12) });
});
afterEach(() => {
  toast.dismiss();
  server.resetHandlers();
  vi.useRealTimers();
});
afterAll(() => {
  server.close();
});

const stamps: Transaction = {
  id: 'stamps',
  kind: 'EXPENSE',
  label: 'Timbres',
  amount: 1000,
  currency: 'EUR',
  date: '2026-12-10',
  transferAccount: null,
  recurrenceId: null,
  opening: false,
  tags: [],
  createdBy: mockGuest,
  createdAt: '2026-12-10T09:30:00.000Z',
};

/** An account of Grace, shared with Ada, the user. */
const received = mockAccount({
  id: 'joint',
  name: 'Compte joint',
  holder: mockGuest,
  transactions: [stamps, { ...stamps, id: 'gift', label: 'Cadeau', createdBy: null }],
});

function open(path: string, shares: { accountId: string; email: string }[] = []) {
  const mocks = createAccountantMocks({ accounts: [mockAccount(), received], shares });
  server.use(...mocks.handlers);
  const router = renderAccountantAt(path);
  return { ...mocks, router };
}

/** The labels of the options of the account on screen. */
async function menuOptions() {
  await userEvent.click(await screen.findByRole('button', { name: fr.account.menu }));
  const menu = await screen.findByRole('dialog', { name: fr.account.menu });
  return within(menu)
    .getAllByRole('button')
    .map((button) => button.textContent);
}

describe('sharing an account', () => {
  it('shares an account of the user from its options, then removes somebody', async () => {
    const { accountant } = open('/accounts/current');
    const members = async () =>
      (await accountant.getAccount({ id: 'mock-user' }, 'current'))?.members.map(
        ({ email }) => email,
      );

    expect(await menuOptions()).toEqual([
      'Modifier',
      'Récurrences',
      'Tags',
      'Historique',
      'Partager',
      'Exporter',
      'Supprimer',
    ]);
    await userEvent.click(screen.getByRole('button', { name: fr.share.open }));
    const drawer = await screen.findByRole('dialog', { name: fr.share.title });
    const email = within(drawer).getByRole('textbox', { name: authFr.share.emailLabel });
    await userEvent.type(email, 'Grace@Example.com{Enter}');

    expect(await within(drawer).findByText('Grace Hopper')).toBeInTheDocument();
    expect(await members()).toEqual(['grace@example.com']);

    await userEvent.click(within(drawer).getByRole('button', { name: 'Retirer Grace Hopper' }));
    const confirm = await screen.findByRole('alertdialog');
    expect(confirm).toHaveTextContent(fr.share.removeDescription);
    await userEvent.click(
      within(confirm).getByRole('button', { name: authFr.members.removeConfirm }),
    );
    await waitFor(async () => {
      expect(await members()).toEqual([]);
    });
  });

  it('lets a guest leave an account shared with them, which they cannot share nor delete', async () => {
    const { accountant, router } = open('/accounts/joint', [
      { accountId: 'joint', email: 'ada@example.com' },
    ]);

    expect(await menuOptions()).toEqual([
      'Modifier',
      'Récurrences',
      'Tags',
      'Historique',
      'Exporter',
      fr.leave.open,
    ]);
    await userEvent.click(screen.getByRole('button', { name: fr.leave.open }));
    const confirm = await screen.findByRole('alertdialog', {
      name: 'Quitter « Compte joint » ?',
    });
    await userEvent.click(within(confirm).getByRole('button', { name: fr.leave.confirm }));

    expect(await screen.findByText(fr.leave.left)).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/accounts');
    expect(await accountant.listAccounts({ id: 'mock-user' }, '2026-12-20')).toHaveLength(1);
    expect(screen.queryByRole('link', { name: 'Compte joint' })).not.toBeInTheDocument();
  });

  it('tells who added each transaction of a shared account, and when', async () => {
    open('/accounts/joint?view=operations', [{ accountId: 'joint', email: 'ada@example.com' }]);

    const row = await screen.findByRole('button', { name: /Timbres/u });
    expect(row).toHaveTextContent('Ajoutée par Grace Hopper');
    expect(screen.getByRole('button', { name: /Cadeau/u })).toHaveTextContent(
      'Ajoutée par Utilisateur supprimé',
    );
    await userEvent.click(row);
    const form = await screen.findByRole('dialog');
    expect(form).toHaveTextContent('Ajoutée par Grace Hopper le jeudi 10 décembre');
  });

  it('tells nothing of the authors in an account that is not shared', async () => {
    const mocks = createAccountantMocks({
      accounts: [mockAccount({ transactions: [{ ...stamps, createdBy: mockHolder }] })],
    });
    server.use(...mocks.handlers);
    renderAccountantAt('/accounts/current?view=operations');

    const row = await screen.findByRole('button', { name: /Timbres/u });
    expect(row).not.toHaveTextContent('Ajoutée par');
    await userEvent.click(row);
    expect(await screen.findByRole('dialog')).not.toHaveTextContent('Ajoutée par');
  });

  it('tells in the list who shares an account, and which accounts the user shares', async () => {
    open('/accounts', [
      { accountId: 'joint', email: 'ada@example.com' },
      { accountId: 'current', email: 'grace@example.com' },
    ]);

    const [own, shared] = await screen.findAllByRole('listitem');
    expect(
      within(own ?? document.body).getByRole('img', { name: fr.account.shared }),
    ).toBeVisible();
    expect(own).toHaveTextContent('Titulaire : Ada Lovelace');
    expect(shared).toHaveTextContent('Partagé par Grace Hopper');
    expect(
      within(shared ?? document.body).queryByRole('img', { name: fr.account.shared }),
    ).toBeNull();
  });
});

describe('live updates', () => {
  const grace = { id: 'grace', email: 'grace@example.com' };
  const SHARED = [{ accountId: 'joint', email: 'ada@example.com' }];
  const COFFEE: TransactionBody = {
    kind: 'EXPENSE',
    label: 'Café',
    amount: 250,
    date: '2026-12-20',
    tags: [],
  };

  it('connects only when an account is shared', async () => {
    open('/accounts');

    await screen.findByRole('link', { name: /Compte courant/u });
    expect(MockEventSource.connections.size).toBe(0);
  });

  it.each(['/accounts/joint?view=operations', '/accounts/joint/history'])(
    'shows what others do to the account (%s)',
    async (path) => {
      const { accountant } = open(path, SHARED);
      await screen.findByRole('heading', { level: 1 });
      await waitFor(() => {
        expect([...MockEventSource.connections].map(({ url }) => url)).toEqual([
          '/api/accountant/events',
        ]);
      });

      await accountant.addTransaction(grace, 'joint', COFFEE);
      act(() => {
        MockEventSource.send({ accountId: 'joint' });
      });

      expect(await screen.findByText('Café')).toBeInTheDocument();
    },
  );

  it('closes an account the user lost access to', async () => {
    const { accountant } = open('/accounts/joint', SHARED);
    await screen.findByRole('heading', { level: 1, name: received.name });

    await accountant.leaveAccount({ id: mockHolder.id, email: 'ada@example.com' }, 'joint');
    act(() => {
      MockEventSource.send({ accountId: 'joint' });
    });

    expect(
      await screen.findByRole('heading', { name: fr.account.notFound.title }),
    ).toBeInTheDocument();
  });
});
