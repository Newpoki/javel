import { createAccountantMocks, mockAccount, mockGuest } from '@javel/accountant-data/mocks';
import authFr from '@javel/auth-feature/i18n/fr.json';
import { toast } from '@javel/shared-ui/components/sonner';
import { screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { setupServer } from 'msw/node';

import fr from '../i18n/fr.json';
import { renderAccountantAt } from '../testing.tsx';

const server = setupServer();

beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
});
afterEach(() => {
  toast.dismiss();
  server.resetHandlers();
});
afterAll(() => {
  server.close();
});

/** An account of Grace, shared with Ada, the user. */
const received = mockAccount({ id: 'joint', name: 'Compte joint', holder: mockGuest });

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
