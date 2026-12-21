import { createAccountantMocks, mockAccount } from '@javel/accountant-data/mocks';
import { screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { delay, http } from 'msw';
import { setupServer } from 'msw/node';

import fr from '../i18n/fr.json';
import { renderAccountantAt } from '../testing.tsx';

const ADA = { id: 'mock-user', email: 'ada@example.com' };
const GRACE = { id: 'grace', email: 'grace@example.com' };
const server = setupServer();

beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
});
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 19, 9, 5) });
});
afterEach(() => {
  server.resetHandlers();
  vi.useRealTimers();
});
afterAll(() => {
  server.close();
});

function mocks() {
  const result = createAccountantMocks({ accounts: [mockAccount()] });
  server.use(...result.handlers);
  return result;
}

/** The text of each action on screen, its parts apart. */
function actions() {
  return screen
    .getAllByRole('listitem')
    .filter((item) => item.lastElementChild?.tagName === 'TIME')
    .map((item) =>
      [...item.querySelectorAll('p, li, time')]
        .map((part) => part.textContent)
        .join(' ')
        .replaceAll(/\s/gu, ' '),
    );
}

describe('HistoryPage', () => {
  it('opens from the options of the account, and tells when nothing was done yet', async () => {
    mocks();
    renderAccountantAt('/accounts/current');

    await userEvent.click(await screen.findByRole('button', { name: fr.account.menu }));
    await userEvent.click(await screen.findByRole('button', { name: fr.history.open }));

    expect(
      await screen.findByRole('heading', { level: 1, name: fr.history.title }),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: fr.history.empty.title })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Retour au compte Compte courant' })).toHaveAttribute(
      'href',
      '/accounts/current',
    );
  });

  it('tells who did what, the latest day first, a card per person', async () => {
    const { accountant } = mocks();
    await accountant.shareAccount(ADA, 'current', ['grace@example.com']);
    const stamps = await accountant.addTransaction(GRACE, 'current', {
      kind: 'EXPENSE',
      label: 'Timbres',
      amount: 7556,
      date: '2026-12-19',
      tags: [],
    });
    vi.setSystemTime(new Date(2026, 11, 20, 14, 32));
    await accountant.updateTransaction(GRACE, 'current', stamps?.id ?? '', {
      kind: 'EXPENSE',
      label: 'Timbres',
      amount: 1599,
      date: '2026-12-19',
      tags: [{ name: 'Poste', color: 'RED' }],
    });
    await accountant.deleteTransaction(ADA, 'current', stamps?.id ?? '');

    renderAccountantAt('/accounts/current/history');

    await screen.findByRole('heading', { name: 'dimanche 20 décembre' });
    expect(screen.getAllByRole('heading', { level: 2 }).map((day) => day.textContent)).toEqual([
      'dimanche 20 décembre',
      'samedi 19 décembre',
    ]);
    // A card per person and per day, latest first.
    expect(screen.getAllByTitle(/ /u).map((name) => name.getAttribute('title'))).toEqual([
      'Ada Lovelace',
      'Grace Hopper',
      'Grace Hopper',
      'Ada Lovelace',
    ]);
    expect(actions()).toEqual([
      'A supprimé la dépense Timbres · 15,99 € 14:32',
      'A modifié la dépense Timbres 75,56 € → 15,99 € Tag Poste ajouté 14:32',
      'A ajouté la dépense Timbres · 75,56 € 09:05',
      'A invité Grace Hopper 09:05',
    ]);
  });

  it('shows a skeleton while the history loads', async () => {
    // The router measures the time it waits with the clock.
    vi.useRealTimers();
    const { handlers } = createAccountantMocks({ accounts: [mockAccount()] });
    server.use(
      http.get('/api/accountant/accounts/:accountId/activity', async () => {
        await delay(400);
      }),
      ...handlers,
    );
    renderAccountantAt('/accounts/current/history');

    await waitFor(() => {
      expect(document.querySelector('[aria-busy="true"]')).toBeInTheDocument();
    });
    expect(await screen.findByText(fr.history.empty.title)).toBeVisible();
    expect(document.querySelector('[aria-busy="true"]')).toBeNull();
  });
});
