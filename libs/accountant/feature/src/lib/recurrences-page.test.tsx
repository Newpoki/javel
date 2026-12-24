import { createAccountantMocks, mockAccount } from '@javel/accountant-data/mocks';
import type { RecurrenceBody } from '@javel/accountant-utils';
import { screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { delay, http } from 'msw';
import { setupServer } from 'msw/node';

import { renderAccountantAt } from '../testing.tsx';

const USER = { id: 'mock-user' };
const server = setupServer();

beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
});
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 20, 12) });
});
afterEach(() => {
  server.resetHandlers();
  vi.useRealTimers();
});
afterAll(() => {
  server.close();
});

const NETFLIX: RecurrenceBody = {
  kind: 'EXPENSE',
  label: 'Netflix',
  amount: 1399,
  firstDate: '2026-11-30',
  lastMonth: null,
  tags: [{ name: 'Abonnements', color: 'RED' }],
};

async function renderRecurrences(recurrences: { accountId?: string; body: RecurrenceBody }[] = []) {
  const { handlers, accountant } = createAccountantMocks({
    accounts: [mockAccount(), mockAccount({ id: 'savings', name: 'Livret A' })],
  });
  server.use(...handlers);
  for (const { accountId = 'current', body } of recurrences) {
    await accountant.createRecurrence(USER, accountId, body);
  }
  return { accountant, router: renderAccountantAt('/accounts/current/recurrences') };
}

/** The text of each recurrence on screen. */
const rows = async () =>
  within(await screen.findByRole('list', { name: 'Récurrences' }))
    .getAllByRole('listitem')
    .map((row) => row.textContent.replaceAll(/\s/gu, ' '));

/** The page the navigation of the account tells the user is on. */
const current = () =>
  screen.getAllByRole('link', { current: 'page' }).map((link) => link.textContent);

describe('RecurrencesPage', () => {
  it('lists the recurrences of the account, with what comes back every month', async () => {
    await renderRecurrences([
      { body: NETFLIX },
      {
        body: {
          kind: 'INCOME',
          label: 'Salaire',
          amount: 365_271,
          firstDate: '2026-12-01',
          lastMonth: '2027-05',
          tags: [],
        },
      },
      {
        accountId: 'savings',
        body: {
          kind: 'TRANSFER',
          destinationAccountId: 'current',
          expenseLabel: 'Virement vers Compte courant',
          incomeLabel: 'Virement depuis Livret A',
          amount: 5000,
          firstDate: '2027-02-10',
          lastMonth: null,
          tags: [],
        },
      },
    ]);

    expect(await screen.findByRole('heading', { level: 1, name: 'Compte courant' })).toBeVisible();
    expect(await rows()).toEqual([
      'SalaireLe 1 de chaque mois · jusqu’en mai 20273 652,71 €',
      'Virement depuis Livret ALe 10 de chaque mois · à partir de février 202750,00 €',
      'NetflixLe 30 de chaque mois, ou le dernier jourAbonnements-13,99 €',
    ]);
    expect(screen.getByText('Dépenses fixes').nextElementSibling).toHaveTextContent(
      /^13,99\s€ \/ mois$/u,
    );
    expect(screen.getByText('Entrées fixes').nextElementSibling).toHaveTextContent(
      /^3 702,71\s€ \/ mois$/u,
    );
  });

  it('shows a skeleton while they load, then says when there are none', async () => {
    // The router measures the time it waits with the clock.
    vi.useRealTimers();
    const { handlers } = createAccountantMocks({ accounts: [mockAccount()] });
    server.use(
      http.get('/api/accountant/accounts/:accountId/recurrences', async () => {
        await delay(400);
      }),
      ...handlers,
    );
    renderAccountantAt('/accounts/current/recurrences');

    await waitFor(() => {
      expect(document.querySelector('[aria-busy="true"]')).toBeInTheDocument();
    });
    expect(await screen.findByText('Aucune récurrence')).toBeVisible();
    expect(document.querySelector('[aria-busy="true"]')).toBeNull();
  });

  it('changes a recurrence, its transactions to come with it', async () => {
    const { accountant } = await renderRecurrences([{ body: NETFLIX }]);

    await userEvent.click(
      await screen.findByRole('button', { name: 'Options de la récurrence Netflix' }),
    );
    await userEvent.click(await screen.findByRole('button', { name: 'Modifier' }));
    const amount = await screen.findByRole('textbox', { name: 'Montant' });
    await userEvent.clear(amount);
    await userEvent.type(amount, '19,99');
    const day = screen.getByRole('textbox', { name: 'Jour du mois' });
    await userEvent.clear(day);
    await userEvent.type(day, '32');
    expect(screen.getByRole('button', { name: 'Enregistrer' })).toBeDisabled();
    await userEvent.clear(day);
    await userEvent.type(day, '28');
    await userEvent.type(screen.getByRole('textbox', { name: 'Nombre de mois' }), '3');
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));

    expect(await rows()).toEqual([
      'NetflixLe 28 de chaque mois · jusqu’en janvier 2027Abonnements-19,99 €',
    ]);
    expect((await accountant.getAccount(USER, 'current'))?.transactions).toMatchObject([
      { date: '2026-12-28', amount: 1999 },
      { date: '2026-11-30', amount: 1399 },
    ]);
  });

  it('changes the labels of both sides of a transfer', async () => {
    const { accountant } = await renderRecurrences([
      {
        body: {
          kind: 'TRANSFER',
          destinationAccountId: 'savings',
          expenseLabel: 'Virement vers Livret A',
          incomeLabel: 'Virement depuis Compte courant',
          amount: 5000,
          firstDate: '2026-12-28',
          lastMonth: null,
          tags: [],
        },
      },
    ]);

    await userEvent.click(
      await screen.findByRole('button', {
        name: 'Options de la récurrence Virement vers Livret A',
      }),
    );
    await userEvent.click(await screen.findByRole('button', { name: 'Modifier' }));
    const expenseLabel = await screen.findByRole('textbox', {
      name: 'Libellé dans le compte source',
    });
    const incomeLabel = screen.getByRole('textbox', { name: 'Libellé dans le compte destination' });
    expect(expenseLabel).toHaveValue('Virement vers Livret A');
    expect(incomeLabel).toHaveValue('Virement depuis Compte courant');
    await userEvent.clear(incomeLabel);
    expect(screen.getByRole('button', { name: 'Enregistrer' })).toBeDisabled();
    await userEvent.type(incomeLabel, 'Épargne du mois');
    await userEvent.clear(expenseLabel);
    await userEvent.type(expenseLabel, 'Épargne');
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));

    expect(
      await screen.findByRole('button', { name: 'Options de la récurrence Épargne' }),
    ).toBeVisible();
    expect((await accountant.getAccount(USER, 'current'))?.transactions).toMatchObject([
      { label: 'Épargne' },
    ]);
    expect((await accountant.getAccount(USER, 'savings'))?.transactions).toMatchObject([
      { label: 'Épargne du mois' },
    ]);
  });

  it('stops a recurrence, keeping its past transactions', async () => {
    const { accountant } = await renderRecurrences([{ body: NETFLIX }]);

    await userEvent.click(
      await screen.findByRole('button', { name: 'Options de la récurrence Netflix' }),
    );
    await userEvent.click(await screen.findByRole('button', { name: 'Arrêter' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Arrêter « Netflix » ?' });
    expect(dialog).toHaveTextContent(/Celles déjà passées restent dans le compte/u);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Arrêter' }));

    expect(await screen.findByText('Aucune récurrence')).toBeVisible();
    expect((await accountant.getAccount(USER, 'current'))?.transactions).toMatchObject([
      { date: '2026-11-30', recurrenceId: null },
    ]);
  });

  it('adds a recurrence, repeating from the start', async () => {
    const { accountant } = await renderRecurrences();

    await userEvent.click(await screen.findByRole('button', { name: 'Ajouter une récurrence' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Dépense' }));
    expect(await screen.findByRole('switch', { name: 'Répéter chaque mois' })).toBeChecked();
    await userEvent.type(screen.getByRole('textbox', { name: 'Libellé' }), 'Électricité');
    await userEvent.type(screen.getByRole('textbox', { name: 'Montant' }), '80');
    await userEvent.click(screen.getByRole('button', { name: 'Ajouter' }));

    expect(await rows()).toEqual(['ÉlectricitéLe 20 de chaque mois-80,00 €']);
    expect((await accountant.getAccount(USER, 'current'))?.transactions).toHaveLength(1);
  });

  it('is side by side with the other pages of the account, under its name', async () => {
    const { router } = await renderRecurrences();
    const nav = within(await screen.findByRole('navigation', { name: 'Pages du compte' }));
    expect(current()).toEqual(['Récurrences']);
    expect(nav.getAllByRole('link').map((link) => link.textContent)).toEqual([
      'Aperçu',
      'Récurrences',
      'Tags',
      'Cartes',
      'Historique',
    ]);
    expect(screen.queryByText('Solde actuel')).not.toBeInTheDocument();

    await userEvent.click(nav.getByRole('link', { name: 'Aperçu' }));
    expect(await screen.findByText('Solde actuel')).toBeInTheDocument();
    expect(current()).toEqual(['Aperçu']);

    await userEvent.click(screen.getByRole('tab', { name: 'Opérations' }));
    await waitFor(() => {
      expect(router.state.location.search).toEqual({ view: 'operations' });
    });
    expect(current()).toEqual(['Aperçu']);
    expect(router.history.length).toBe(1);
    expect(screen.getByRole('link', { name: 'Retour aux comptes' })).toHaveAttribute(
      'href',
      '/accounts',
    );
  });
});
