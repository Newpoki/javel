import {
  createAccountantMocks,
  mockAccount,
  mockHolder,
  mockOpening,
  mockTag,
} from '@javel/accountant-data/mocks';
import type { Transaction } from '@javel/accountant-utils';
import { screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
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

const transaction = (changes: Partial<Transaction>): Transaction => ({
  id: 'stamps',
  kind: 'EXPENSE',
  label: 'Timbres',
  amount: 1000,
  currency: 'EUR',
  transferAccount: null,
  recurrenceId: null,
  opening: false,
  debitedAt: null,
  cardPayment: null,
  tags: [],
  createdBy: mockHolder,
  createdAt: '2026-12-01T10:00:00.000Z',
  date: '2026-12-10',
  ...changes,
});

/** The account with these transactions, on the view of its transactions unless told otherwise. */
function renderAccount(
  transactions: Transaction[] = [],
  path = '/accounts/current?view=operations',
) {
  const { handlers, accountant } = createAccountantMocks({
    accounts: [mockAccount({ transactions: [...transactions, mockOpening(10_000)] })],
  });
  server.use(...handlers);
  return { router: renderAccountantAt(path), accountant };
}

const DASHBOARD = '/accounts/current';

/** The text beside a label of the dashboard. */
const valueOf = (label: string) => screen.getByText(label).nextElementSibling;

describe('AccountPage', () => {
  it('opens on its placeholder, even loaded, before drawing its charts', async () => {
    renderAccount([], '/accounts');
    const link = await screen.findByRole('link', { name: 'Compte courant' });
    const shown: string[] = [];
    const observer = new MutationObserver(() => {
      const isPlaceholder = document.querySelector('main [aria-busy="true"]') !== null;
      const now = isPlaceholder ? 'placeholder' : (document.querySelector('h1')?.textContent ?? '');
      if (shown.at(-1) !== now) {
        shown.push(now);
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });

    // Without `act`, which would draw everything before the page is seen.
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', false);
    link.click();
    await vi.waitFor(() => {
      expect(shown.at(-1)).toBe('Compte courant');
    });
    observer.disconnect();
    vi.unstubAllGlobals();

    expect(shown).toEqual(['placeholder', 'Compte courant']);
  });

  it('shows the balance and the transactions of the month', async () => {
    renderAccount([
      transaction({
        id: 'bonus',
        kind: 'INCOME',
        label: 'Prime',
        amount: 5000,
        date: '2026-12-28',
      }),
      transaction({}),
      transaction({ id: 'refund', kind: 'INCOME', label: 'Ami', amount: 2000, date: '2026-12-02' }),
      transaction({ id: 'old', label: 'Ancien', amount: 100, date: '2026-11-02' }),
    ]);

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Compte courant' }),
    ).toBeInTheDocument();
    // The bonus to come this month is already counted.
    expect(valueOf('Solde actuel')).toHaveTextContent(/^159,00\s€$/u);
    expect(screen.getByText('À venir')).toBeInTheDocument();
    expect(screen.queryByText('Ancien')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Comprendre le solde' }));
    const help = await screen.findByRole('dialog', { name: 'Comprendre le solde' });
    const line = (label: string) => within(help).getByText(label).nextElementSibling;
    expect(line('Solde aujourd’hui')).toHaveTextContent(/^109,00\s€$/u);
    expect(line('Entrées à venir ce mois-ci')).toHaveTextContent(/^\+50,00\s€$/u);
    expect(line('Dépenses à venir ce mois-ci')).toHaveTextContent(/^0,00\s€$/u);
  });

  it('only explains the balance when something is to come this month', async () => {
    renderAccount([
      transaction({}),
      transaction({
        id: 'january',
        kind: 'INCOME',
        label: 'Paie',
        amount: 9000,
        date: '2027-01-02',
      }),
    ]);

    expect(await screen.findByRole('heading', { level: 1, name: 'Compte courant' })).toBeVisible();
    expect(valueOf('Solde actuel')).toHaveTextContent(/^90,00\s€$/u);
    expect(screen.queryByRole('button', { name: 'Comprendre le solde' })).not.toBeInTheDocument();
  });

  it('opens on the dashboard, then on the transactions once chosen', async () => {
    const { router } = renderAccount([transaction({})], DASHBOARD);

    expect(await screen.findByRole('tab', { name: 'Dashboard' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(valueOf('Total dépensé')).toHaveTextContent(/^10,00\s€$/u);
    expect(screen.getAllByRole('figure')).toHaveLength(7);
    expect(screen.queryByRole('button', { name: /Timbres/u })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('tab', { name: 'Opérations' }));

    expect(await screen.findByRole('button', { name: /Timbres/u })).toBeInTheDocument();
    expect(screen.queryByText('Total dépensé')).not.toBeInTheDocument();
    expect(screen.queryByRole('figure')).not.toBeInTheDocument();
    expect(router.state.location.search).toEqual({ view: 'operations' });

    await userEvent.click(screen.getByRole('tab', { name: 'Dashboard' }));
    expect(await screen.findByText('Total dépensé')).toBeInTheDocument();
    expect(router.state.location.search).toEqual({});
  });

  it('opens on the dashboard when the view asked for is unknown', async () => {
    renderAccount([], '/accounts/current?view=charts');

    expect(await screen.findByRole('tab', { name: 'Dashboard' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  it('adds up the expenses and the incomes of the period', async () => {
    renderAccount(
      [
        transaction({ id: 'gifts', amount: 500, date: '2026-12-28' }),
        transaction({}),
        transaction({ id: 'refund', kind: 'INCOME', amount: 2000, date: '2026-12-02' }),
        transaction({ id: 'old', amount: 100, date: '2026-11-02' }),
      ],
      DASHBOARD,
    );

    expect(await screen.findByText('Total dépensé')).toBeInTheDocument();
    expect(valueOf('Total dépensé')).toHaveTextContent(/^15,00\s€$/u);
    expect(screen.getByText(/^dont 5,00\s€$/u)).toBeInTheDocument();
    expect(valueOf('Total reçu')).toHaveTextContent(/^20,00\s€$/u);

    await userEvent.click(screen.getByRole('button', { name: '3 mois' }));
    expect(valueOf('Total dépensé')).toHaveTextContent(/^11,00\s€$/u);
    expect(screen.queryByText(/^dont/u)).not.toBeInTheDocument();
  });

  it('explains what is still to come in a total', async () => {
    renderAccount(
      [transaction({ id: 'gifts', amount: 500, date: '2026-12-28' }), transaction({})],
      DASHBOARD,
    );

    await userEvent.click(
      await screen.findByRole('button', { name: 'Comprendre le total dépensé' }),
    );

    const help = await screen.findByRole('dialog', { name: 'Comprendre le total dépensé' });
    expect(help).toHaveTextContent(/des cadeaux de Noël datés du 23/u);
    expect(within(help).getByText('Déjà dépensé').nextElementSibling).toHaveTextContent(/^10,00/u);
    expect(within(help).getByText('À venir').nextElementSibling).toHaveTextContent(/^5,00/u);
    // Nothing to explain when nothing is to come.
    expect(screen.queryByLabelText('Comprendre le total reçu')).not.toBeInTheDocument();
  });

  it('draws the balance over the period, dashed for the days to come', async () => {
    renderAccount([transaction({ id: 'bonus', kind: 'INCOME', date: '2026-12-28' })], DASHBOARD);

    const figure = await screen.findByRole('figure', { name: /de 100,00\s€ à 110,00\s€$/u });
    const lines = figure.querySelectorAll('path.recharts-area-curve');
    expect(lines).toHaveLength(2);
    expect(lines[1]).toHaveAttribute('stroke-dasharray', '4 4');
    expect(screen.getByText('Solde prévu')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: '3 mois' }));

    expect(screen.getByRole('figure', { name: /de 100,00\s€ à 100,00\s€$/u })).toBeInTheDocument();
    expect(screen.queryByText('Solde prévu')).not.toBeInTheDocument();
  });

  it('draws what came in and what went out beside the balance', async () => {
    renderAccount(
      [
        transaction({}),
        transaction({ id: 'pay', kind: 'INCOME', label: 'Paie', amount: 5000, date: '2026-12-02' }),
      ],
      DASHBOARD,
    );

    expect(
      await screen.findByRole('figure', {
        name: /^Évolution du solde, de 100,00\s€ à 140,00\s€$/u,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('figure', { name: /^Cumul des entrées d’argent, de 0,00\s€ à 50,00\s€$/u }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('figure', { name: /^Cumul des dépenses, de 0,00\s€ à 10,00\s€$/u }),
    ).toBeInTheDocument();
    // Kinds only filter the transactions.
    expect(screen.queryByRole('button', { name: 'Dépenses' })).not.toBeInTheDocument();
  });

  it('shows older transactions once a longer period is chosen', async () => {
    renderAccount([transaction({ date: '2026-10-02' })]);

    expect(await screen.findByText('Aucune opération sur cette période.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: '3 mois' }));

    expect(screen.getByRole('button', { name: /Timbres/u })).toBeInTheDocument();
  });

  it('compares what came in with what went out, those to come included', async () => {
    renderAccount(
      [
        transaction({}),
        transaction({ id: 'gifts', amount: 2000, date: '2026-12-28' }),
        transaction({ id: 'pay', kind: 'INCOME', label: 'Paie', amount: 9000, date: '2026-12-02' }),
      ],
      DASHBOARD,
    );

    const ring = await screen.findByRole('figure', { name: /^Entrées : 90,00\s€/u });
    expect(ring).toHaveAccessibleName(
      /^Entrées : 90,00\s€, dépenses : 30,00\s€, différence : \+60,00\s€$/u,
    );
    const card = ring.closest('[data-slot="card"]');
    expect(card).toHaveTextContent(/Entrées90,00\s€75\s%/u);
    expect(card).toHaveTextContent(/Dépenses30,00\s€25\s%/u);
    expect(card).toHaveTextContent(/Entrées − dépenses\+60,00\s€$/u);
  });

  it('compares what recurrences spent with the rest, transfers included', async () => {
    renderAccount(
      [
        transaction({ id: 'rent', label: 'Loyer', amount: 6000, recurrenceId: 'rent' }),
        transaction({
          id: 'savings',
          label: 'Épargne',
          amount: 1500,
          date: '2026-12-28',
          recurrenceId: 'savings',
          transferAccount: { id: 'savings', name: 'Livret A' },
        }),
        transaction({}),
        transaction({
          id: 'gift',
          amount: 1500,
          transferAccount: { id: 'savings', name: 'Livret A' },
        }),
        transaction({
          id: 'pay',
          kind: 'INCOME',
          label: 'Paie',
          amount: 9000,
          recurrenceId: 'pay',
        }),
      ],
      DASHBOARD,
    );

    const ring = await screen.findByRole('figure', { name: /^Dépenses récurrentes/u });
    expect(ring).toHaveAccessibleName(/^Dépenses récurrentes : 75,00\s€, ponctuelles : 25,00\s€$/u);
    const card = ring.closest('[data-slot="card"]');
    expect(card).toHaveTextContent(/Récurrentes75,00\s€75\s%/u);
    expect(card).toHaveTextContent(/Ponctuelles25,00\s€25\s%/u);
    expect(card).toHaveTextContent(/Total des dépenses100,00\s€$/u);
  });

  it('compares what the bank debited with the rest, those to come included', async () => {
    const debitedAt = '2026-12-10T10:00:00.000Z';
    renderAccount(
      [
        transaction({ id: 'rent', label: 'Loyer', amount: 7500, debitedAt }),
        transaction({}),
        transaction({ id: 'savings', amount: 1500, date: '2026-12-28', debitedAt }),
        transaction({ id: 'pay', kind: 'INCOME', amount: 9000 }),
      ],
      DASHBOARD,
    );

    const ring = await screen.findByRole('figure', { name: /^Dépenses non débitées/u });
    expect(ring).toHaveAccessibleName(/^Dépenses non débitées : 25,00\s€, débitées : 75,00\s€$/u);
    const card = ring.closest('[data-slot="card"]');
    expect(card).toHaveTextContent(/Non débitées \(2\)25,00\s€25\s%/u);
    expect(card).toHaveTextContent(/Débitées \(1\)75,00\s€75\s%/u);
    expect(card).toHaveTextContent(/Total des dépenses100,00\s€$/u);
  });

  it('tells when nothing came in nor went out', async () => {
    renderAccount([], DASHBOARD);

    expect(await screen.findByText('Aucune opération sur la période')).toBeInTheDocument();
    // That of recurring expenses, and that of debited ones.
    expect(screen.getAllByText('Aucune dépense sur la période')).toHaveLength(2);
    expect(screen.queryByText(/%/u)).not.toBeInTheDocument();
  });

  it('shows what was spent with each tag, or with those chosen only', async () => {
    const post = mockTag();
    const work = mockTag({ id: 'work', name: 'Travail', color: 'BLUE' });
    const { handlers } = createAccountantMocks({
      tags: [post, work],
      accounts: [
        mockAccount({
          transactions: [
            transaction({ tags: [post] }),
            transaction({ id: 'rent', label: 'Loyer', amount: 70_000 }),
            transaction({ id: 'pay', kind: 'INCOME', label: 'Paie', amount: 5000, tags: [work] }),
          ],
        }),
      ],
    });
    server.use(...handlers);
    renderAccountantAt(DASHBOARD);

    expect(
      await screen.findByRole('figure', {
        name: /^Dépenses par tag : Sans tag : 700,00\s€, Poste : 10,00\s€$/u,
      }),
    ).toBeInTheDocument();

    await userEvent.click(screen.getByRole('combobox', { name: 'Filtrer par tags' }));
    await userEvent.click(await screen.findByRole('option', { name: 'Travail' }));
    await userEvent.keyboard('{Escape}');

    expect(await screen.findByText('Aucune dépense sur cette période.')).toBeInTheDocument();
  });

  it('names the 4 tags most spent with, then puts the others together', async () => {
    const names = ['Loyer', 'Courses', 'Essence', 'Sorties', 'Cadeaux', 'Livres'];
    const tags = names.map((name) => mockTag({ id: name, name }));
    const { handlers } = createAccountantMocks({
      tags,
      accounts: [
        mockAccount({
          transactions: tags.map((tag, index) =>
            transaction({ id: tag.id, amount: (6 - index) * 1000, tags: [tag] }),
          ),
        }),
      ],
    });
    server.use(...handlers);
    renderAccountantAt(DASHBOARD);

    const ring = await screen.findByRole('figure', { name: /^Dépenses par tag/u });
    expect(ring).toHaveAccessibleName(
      /^Dépenses par tag : Loyer : 60,00\s€, Courses : 50,00\s€, Essence : 40,00\s€, Sorties : 30,00\s€, 2 autres tags : 30,00\s€$/u,
    );
    expect(ring.closest('[data-slot="card"]')).toHaveTextContent(/2 autres tags30,00\s€14\s%/u);
  });

  it('filters the transactions by kind', async () => {
    renderAccount([
      transaction({}),
      transaction({ id: 'refund', kind: 'INCOME', label: 'Ami', amount: 2000, date: '2026-12-02' }),
    ]);

    expect(await screen.findByRole('button', { name: 'Tout' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Dépenses' }));

    expect(screen.getByRole('button', { name: /Timbres/u })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Ami/u })).not.toBeInTheDocument();
    // The balance stays that of the account.
    expect(valueOf('Solde actuel')).toHaveTextContent(/^110,00\s€$/u);

    await userEvent.click(screen.getByRole('button', { name: 'Entrées' }));

    expect(screen.getByRole('button', { name: /Ami/u })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Timbres/u })).not.toBeInTheDocument();
  });

  it('filters the totals, the chart and the transactions by tags', async () => {
    const post = mockTag();
    const work = mockTag({ id: 'work', name: 'Travail', color: 'BLUE' });
    const { handlers } = createAccountantMocks({
      tags: [post, work],
      accounts: [
        mockAccount({
          transactions: [
            transaction({ tags: [post] }),
            transaction({ id: 'pay', kind: 'INCOME', label: 'Paie', amount: 5000, tags: [work] }),
            transaction({ id: 'rent', label: 'Loyer', amount: 70_000 }),
          ],
        }),
      ],
    });
    server.use(...handlers);
    renderAccountantAt(DASHBOARD);

    await userEvent.click(await screen.findByRole('combobox', { name: 'Filtrer par tags' }));
    await userEvent.click(await screen.findByRole('option', { name: 'Poste' }));
    await userEvent.click(screen.getByRole('option', { name: 'Travail' }));
    await userEvent.keyboard('{Escape}');

    expect(valueOf('Total dépensé')).toHaveTextContent(/^10,00/u);
    expect(
      screen.getByRole('figure', { name: /^Entrées moins dépenses, de 0,00\s€ à 40,00\s€$/u }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('figure', { name: /^Cumul des dépenses, de 0,00\s€ à 10,00\s€$/u }),
    ).toBeInTheDocument();
    expect(valueOf('Solde actuel')).toHaveTextContent(/^-660,00/u);

    // The tags stay chosen on the other view.
    await userEvent.click(screen.getByRole('tab', { name: 'Opérations' }));
    expect(await screen.findByRole('button', { name: /Timbres/u })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Paie/u })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Loyer/u })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Entrées' }));
    expect(screen.queryByRole('button', { name: /Timbres/u })).not.toBeInTheDocument();

    // What is added without these tags shows nonetheless.
    await userEvent.click(screen.getByRole('button', { name: 'Ajouter une opération' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Entrée d’argent' }));
    await userEvent.type(await screen.findByRole('textbox', { name: 'Libellé' }), 'Cadeau');
    await userEvent.type(screen.getByRole('textbox', { name: 'Montant' }), '5');
    await userEvent.click(screen.getByRole('button', { name: 'Ajouter' }));
    expect(await screen.findByRole('button', { name: /Cadeau/u })).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Filtrer par tags' })).toHaveTextContent(
      'Tous les tags',
    );
    expect(screen.getByRole('button', { name: 'Entrées' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('searches the transactions by label, whatever their accents and case', async () => {
    renderAccount([
      transaction({}),
      transaction({ id: 'power', label: 'Électricité', amount: 4000, date: '2026-12-05' }),
    ]);

    await userEvent.type(
      await screen.findByRole('searchbox', { name: 'Rechercher une opération' }),
      'ELECTRI',
    );

    expect(screen.getByRole('button', { name: /Électricité/u })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Timbres/u })).not.toBeInTheDocument();

    await userEvent.type(screen.getByRole('searchbox'), 'x');
    expect(screen.getByText('Aucune opération ne correspond à « ELECTRIx ».')).toBeInTheDocument();

    // What is added without it shows nonetheless.
    await userEvent.click(screen.getByRole('button', { name: 'Ajouter une opération' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Dépense' }));
    await userEvent.type(await screen.findByRole('textbox', { name: 'Libellé' }), 'Pain');
    await userEvent.type(screen.getByRole('textbox', { name: 'Montant' }), '2');
    await userEvent.click(screen.getByRole('button', { name: 'Ajouter' }));
    expect(await screen.findByRole('button', { name: /Pain/u })).toBeInTheDocument();
    expect(screen.getByRole('searchbox')).toHaveValue('');
  });

  it('shows everything again when what was added would be hidden', async () => {
    renderAccount();

    await userEvent.click(await screen.findByRole('button', { name: 'Entrées' }));
    await userEvent.click(screen.getByRole('button', { name: 'Ajouter une opération' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Dépense' }));
    await userEvent.type(await screen.findByRole('textbox', { name: 'Libellé' }), 'Timbres');
    await userEvent.type(screen.getByRole('textbox', { name: 'Montant' }), '5');
    await userEvent.click(screen.getByRole('button', { name: 'Ajouter' }));

    expect(await screen.findByRole('button', { name: /Timbres/u })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tout' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('tags an expense, a new tag being created with it only', async () => {
    const { handlers, accountant } = createAccountantMocks({
      accounts: [mockAccount()],
      tags: [mockTag(), mockTag({ id: 'work', name: 'Travail', color: 'BLUE' })],
    });
    server.use(...handlers);
    renderAccountantAt('/accounts/current?view=operations');
    const names = async () =>
      ((await accountant.listTags(USER, 'current')) ?? []).map(({ name }) => name);

    await userEvent.click(await screen.findByRole('button', { name: 'Ajouter une opération' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Dépense' }));
    await userEvent.type(await screen.findByRole('textbox', { name: 'Libellé' }), 'Timbres');
    await userEvent.type(screen.getByRole('textbox', { name: 'Montant' }), '5');
    const field = screen.getByRole('combobox', { name: 'Tags' });
    await userEvent.click(field);
    await userEvent.click(await screen.findByRole('option', { name: 'Poste' }));
    await userEvent.keyboard('Cadeau');
    await userEvent.click(await screen.findByRole('option', { name: 'Créer « Cadeau »' }));

    expect(field).toHaveTextContent('PosteCadeau');
    expect(screen.getByRole('option', { name: /^Cadeau/u })).toBeInTheDocument();
    expect(await names()).toEqual(['Poste', 'Travail']);
    await userEvent.keyboard('{Escape}');
    await userEvent.click(await screen.findByRole('button', { name: 'Ajouter' }));

    expect(
      await screen.findByRole('button', { name: /Timbres.*Cadeau.*Poste/u }),
    ).toBeInTheDocument();
    expect(await names()).toEqual(['Cadeau', 'Poste', 'Travail']);
  });

  it('adds an expense, dated today', async () => {
    renderAccount();

    await userEvent.click(await screen.findByRole('button', { name: 'Ajouter une opération' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Dépense' }));
    await userEvent.type(await screen.findByRole('textbox', { name: 'Libellé' }), 'Achat timbre');
    const submit = screen.getByRole('button', { name: 'Ajouter' });
    expect(submit).toBeDisabled();
    await userEvent.type(screen.getByRole('textbox', { name: 'Montant' }), '0');
    expect(submit).toBeDisabled();
    await userEvent.clear(screen.getByRole('textbox', { name: 'Montant' }));
    await userEvent.type(screen.getByRole('textbox', { name: 'Montant' }), '75,56');
    await userEvent.click(submit);

    const added = await screen.findByRole('button', { name: /Achat timbre.*-75,56/u });
    // It stands out, alone, for a moment.
    await waitFor(() => {
      expect(added.closest('li')).toHaveClass('animate-highlight');
    });
    expect(document.querySelectorAll('.animate-highlight')).toHaveLength(1);
    expect(valueOf('Solde actuel')).toHaveTextContent(/^24,44\s€$/u);
  });

  it('repeats an expense every month, for a number of months', async () => {
    const { accountant } = renderAccount();

    await userEvent.click(await screen.findByRole('button', { name: 'Ajouter une opération' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Dépense' }));
    await userEvent.type(await screen.findByRole('textbox', { name: 'Libellé' }), 'Crédit auto');
    await userEvent.type(screen.getByRole('textbox', { name: 'Montant' }), '250');
    await userEvent.click(screen.getByRole('switch', { name: 'Répéter chaque mois' }));
    expect(screen.getByText('Le 20 de chaque mois, à partir de décembre 2026.')).toBeVisible();
    expect(screen.getByRole('switch', { name: 'Débité du compte' })).toHaveAccessibleDescription(
      /^Pour le premier mois seulement/u,
    );
    expect(screen.getByText(/^Sans fin/u)).toBeVisible();
    await userEvent.type(screen.getByRole('textbox', { name: 'Nombre de mois' }), '0');
    expect(screen.getByRole('button', { name: 'Ajouter' })).toBeDisabled();
    await userEvent.type(screen.getByRole('textbox', { name: 'Nombre de mois' }), '{Backspace}24');
    expect(screen.getByText('Dernier mois : novembre 2028.')).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Ajouter' }));

    expect(
      await screen.findByText('Récurrence créée : l’opération reviendra chaque mois.'),
    ).toBeVisible();
    const added = await screen.findByRole('button', { name: /Crédit auto.*-250,00/u });
    await waitFor(() => {
      expect(added.closest('li')).toHaveClass('animate-highlight');
    });
    expect(await accountant.listRecurrences(USER, 'current')).toMatchObject([
      { kind: 'EXPENSE', label: 'Crédit auto', amount: 25_000, day: 20, lastMonth: '2028-11' },
    ]);
  });

  it('repeats a transfer every month', async () => {
    const { handlers, accountant } = createAccountantMocks({
      accounts: [mockAccount(), mockAccount({ id: 'savings', name: 'Livret A' })],
    });
    server.use(...handlers);
    renderAccountantAt('/accounts/current?view=operations');

    await userEvent.click(await screen.findByRole('button', { name: 'Ajouter une opération' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Virement interne' }));
    await userEvent.type(await screen.findByRole('textbox', { name: 'Montant' }), '200');
    await userEvent.click(screen.getByRole('switch', { name: 'Répéter chaque mois' }));
    const debited = screen.getByRole('switch', { name: 'Virement effectué' });
    expect(debited).toBeChecked();
    expect(debited).toHaveAccessibleDescription('Pour tous les mois.');
    await userEvent.click(screen.getByRole('button', { name: 'Valider le virement' }));

    expect(
      await screen.findByRole('button', { name: /Virement vers Livret A.*-200,00/u }),
    ).toBeInTheDocument();
    const [recurrence] = (await accountant.listRecurrences(USER, 'current')) ?? [];
    expect(recurrence).toMatchObject({ kind: 'TRANSFER', destination: { id: 'savings' } });
    expect((await accountant.getAccount(USER, 'savings'))?.transactions).toMatchObject([
      { kind: 'INCOME', label: 'Virement depuis Compte courant', recurrenceId: recurrence?.id },
    ]);
  });

  it('deletes the transaction of one month of a recurrence only', async () => {
    const { handlers, accountant } = createAccountantMocks({ accounts: [mockAccount()] });
    server.use(...handlers);
    await accountant.createRecurrence(USER, 'current', {
      kind: 'EXPENSE',
      label: 'Netflix',
      amount: 1399,
      firstDate: '2026-11-05',
      lastMonth: null,
      tags: [],
    });
    renderAccountantAt('/accounts/current?view=operations');

    await userEvent.click(await screen.findByRole('button', { name: /Netflix\s*\(Récurrente\)/u }));
    expect(await screen.findByText(/la modifier ne change que ce mois/u)).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Supprimer l’opération' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(dialog).toHaveTextContent(/Seulement ce mois-ci : la récurrence continue/u);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Supprimer' }));

    expect(await screen.findByText('Aucune opération sur cette période.')).toBeInTheDocument();
    expect(await accountant.listRecurrences(USER, 'current')).toHaveLength(1);
    expect((await accountant.getAccount(USER, 'current'))?.transactions).toMatchObject([
      { date: '2026-11-05' },
    ]);
  });

  it('counts a salary to come this month in the balance', async () => {
    renderAccount();

    await userEvent.click(await screen.findByRole('button', { name: 'Ajouter une opération' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Entrée d’argent' }));
    await userEvent.type(await screen.findByRole('textbox', { name: 'Libellé' }), 'Salaire');
    await userEvent.type(screen.getByRole('textbox', { name: 'Montant' }), '2000');
    await userEvent.click(screen.getByRole('button', { name: 'Date' }));
    await userEvent.click(await screen.findByRole('button', { name: /28 décembre 2026/u }));
    expect(await screen.findByText(/^Cette date est à venir/u)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Ajouter' }));

    expect(await screen.findByRole('button', { name: /Salaire/u })).toBeInTheDocument();
    expect(screen.getByText('À venir')).toBeInTheDocument();
    expect(valueOf('Solde actuel')).toHaveTextContent(/^2\s100,00\s€$/u);
  });

  it('transfers money to another account', async () => {
    const { handlers, accountant } = createAccountantMocks({
      accounts: [
        mockAccount({ transactions: [mockOpening(10_000)] }),
        mockAccount({ id: 'savings', name: 'Livret A & co' }),
        mockAccount({ id: 'joint', name: 'Compte joint' }),
      ],
    });
    server.use(...handlers);
    renderAccountantAt('/accounts/current?view=operations');

    await userEvent.click(await screen.findByRole('button', { name: 'Ajouter une opération' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Virement interne' }));
    expect(await screen.findByRole('combobox', { name: 'Compte source' })).toHaveTextContent(
      'Compte courant',
    );
    await userEvent.type(screen.getByRole('textbox', { name: 'Montant' }), '-25,50');
    expect(screen.getByRole('textbox', { name: 'Montant' })).toHaveValue('25,50');
    const submit = screen.getByRole('button', { name: 'Valider le virement' });
    expect(submit).toBeDisabled();
    await userEvent.click(screen.getByRole('combobox', { name: 'Compte destination' }));
    await userEvent.click(await screen.findByRole('option', { name: 'Livret A & co' }));
    await userEvent.click(submit);

    const added = await screen.findByRole('button', {
      name: /Virement vers Livret A & co.*-25,50/u,
    });
    await waitFor(() => {
      expect(added.closest('li')).toHaveClass('animate-highlight');
    });
    expect(valueOf('Solde actuel')).toHaveTextContent(/^74,50\s€$/u);
    expect((await accountant.getAccount(USER, 'savings'))?.transactions).toMatchObject([
      { kind: 'INCOME', label: 'Virement depuis Compte courant', amount: 2550, date: '2026-12-20' },
    ]);
  });

  it('proposes the labels of a transfer from its accounts, until they are written', async () => {
    const { handlers, accountant } = createAccountantMocks({
      accounts: [
        mockAccount({ transactions: [mockOpening(10_000)] }),
        mockAccount({ id: 'savings', name: 'Livret A' }),
        mockAccount({ id: 'joint', name: 'Compte joint' }),
      ],
    });
    server.use(...handlers);
    renderAccountantAt('/accounts/current?view=operations');

    await userEvent.click(await screen.findByRole('button', { name: 'Ajouter une opération' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Virement interne' }));
    expect(
      await screen.findByRole('textbox', { name: 'Libellé dans le compte source' }),
    ).toHaveValue('');
    await userEvent.click(screen.getByRole('combobox', { name: 'Compte destination' }));
    await userEvent.click(await screen.findByRole('option', { name: 'Livret A' }));
    const expenseLabel = screen.getByRole('textbox', { name: 'Libellé dans le compte source' });
    const incomeLabel = screen.getByRole('textbox', { name: 'Libellé dans le compte destination' });
    expect(expenseLabel).toHaveValue('Virement vers Livret A');
    expect(incomeLabel).toHaveValue('Virement depuis Compte courant');

    await userEvent.click(screen.getByRole('combobox', { name: 'Compte destination' }));
    await userEvent.click(await screen.findByRole('option', { name: 'Compte joint' }));
    expect(expenseLabel).toHaveValue('Virement vers Compte joint');

    await userEvent.type(screen.getByRole('textbox', { name: 'Montant' }), '30');
    await userEvent.clear(expenseLabel);
    const submit = screen.getByRole('button', { name: 'Valider le virement' });
    expect(submit).toBeDisabled();
    await userEvent.type(expenseLabel, 'Courses du mois');
    await userEvent.clear(incomeLabel);
    await userEvent.type(incomeLabel, 'Part de Jason');
    await userEvent.click(screen.getByRole('combobox', { name: 'Compte destination' }));
    await userEvent.click(await screen.findByRole('option', { name: 'Livret A' }));
    expect(expenseLabel).toHaveValue('Courses du mois');
    await userEvent.click(submit);

    expect(
      await screen.findByRole('button', { name: /Courses du mois.*-30,00/u }),
    ).toBeInTheDocument();
    expect((await accountant.getAccount(USER, 'savings'))?.transactions).toMatchObject([
      { kind: 'INCOME', label: 'Part de Jason', amount: 3000 },
    ]);
  });

  it('changes and deletes a transfer in both accounts', async () => {
    const { handlers, accountant } = createAccountantMocks({
      accounts: [mockAccount(), mockAccount({ id: 'savings', name: 'Livret A' })],
    });
    server.use(...handlers);
    await accountant.transfer(USER, {
      sourceAccountId: 'current',
      destinationAccountId: 'savings',
      amount: 1000,
      date: '2026-12-20',
      expenseLabel: 'Virement vers Livret A',
      incomeLabel: 'Virement depuis Compte courant',
      tags: [],
    });
    const savings = async () => (await accountant.getAccount(USER, 'savings'))?.transactions;
    renderAccountantAt('/accounts/current?view=operations');

    await userEvent.click(await screen.findByRole('button', { name: /Virement vers Livret A/u }));
    expect(await screen.findByText(/changeront aussi dans le compte « Livret A »/u)).toBeVisible();
    const amount = screen.getByRole('textbox', { name: 'Montant' });
    await userEvent.clear(amount);
    await userEvent.type(amount, '25');
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await userEvent.click(await screen.findByRole('button', { name: /Livret A.*-25,00/u }));
    expect(await savings()).toMatchObject([{ kind: 'INCOME', amount: 2500 }]);

    await userEvent.click(await screen.findByRole('button', { name: 'Supprimer l’opération' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(dialog).toHaveTextContent('Ce virement sera aussi supprimé du compte « Livret A ».');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Supprimer' }));

    expect(await screen.findByText('Aucune opération sur cette période.')).toBeInTheDocument();
    expect(await savings()).toEqual([]);
  });

  it('receives money from the only other account by swapping them', async () => {
    const { handlers } = createAccountantMocks({
      accounts: [mockAccount(), mockAccount({ id: 'savings', name: 'Livret A' })],
    });
    server.use(...handlers);
    renderAccountantAt('/accounts/current?view=operations');

    await userEvent.click(await screen.findByRole('button', { name: 'Ajouter une opération' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Virement interne' }));
    await userEvent.click(await screen.findByRole('combobox', { name: 'Compte source' }));
    await userEvent.click(await screen.findByRole('option', { name: 'Livret A' }));
    expect(screen.getByRole('combobox', { name: 'Compte destination' })).toHaveTextContent(
      'Compte courant',
    );
    await userEvent.type(screen.getByRole('textbox', { name: 'Montant' }), '10');
    await userEvent.click(screen.getByRole('button', { name: 'Valider le virement' }));

    expect(
      await screen.findByRole('button', {
        name: /Virement depuis Livret A\s*\(Créditée\)\s*10,00\s€$/u,
      }),
    ).toBeInTheDocument();
  });

  it('asks for a second account before any transfer', async () => {
    renderAccount();

    await userEvent.click(await screen.findByRole('button', { name: 'Ajouter une opération' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Virement interne' }));

    expect(
      await screen.findByText('Ajoutez un deuxième compte pour faire un virement.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Valider le virement' })).toBeDisabled();
  });

  it('tells the transactions that the bank debited, from their day only', async () => {
    const debitedAt = '2026-12-01T10:00:00.000Z';
    renderAccount([
      transaction({ id: 'rent', label: 'Loyer', debitedAt }),
      transaction({ id: 'pay', kind: 'INCOME', label: 'Paie', debitedAt }),
      transaction({}),
      transaction({ id: 'savings', label: 'Épargne', date: '2026-12-28', debitedAt }),
    ]);

    expect(await screen.findByRole('button', { name: /Loyer\s*\(Débitée\)/u })).toBeVisible();
    expect(screen.getByRole('button', { name: /Paie\s*\(Créditée\)/u })).toBeVisible();
    expect(screen.getByRole('button', { name: /Timbres/u })).not.toHaveAccessibleName(/Débitée/u);
    expect(screen.getByRole('button', { name: /Épargne/u })).not.toHaveAccessibleName(/Débitée/u);
  });

  it('tells that a transaction is debited, between its date and its tags', async () => {
    const { accountant } = renderAccount([transaction({})]);
    const debitedAt = async () =>
      (await accountant.getAccount(USER, 'current'))?.transactions.find(({ id }) => id === 'stamps')
        ?.debitedAt;

    await userEvent.click(await screen.findByRole('button', { name: /Timbres/u }));
    const debited = await screen.findByRole('switch', { name: 'Débité du compte' });
    expect(debited).not.toBeChecked();
    const form = screen.getByRole('dialog');
    const { DOCUMENT_POSITION_FOLLOWING: FOLLOWING } = Node;
    expect(
      within(form).getByText('Date').compareDocumentPosition(debited) & FOLLOWING,
    ).toBeTruthy();
    expect(
      debited.compareDocumentPosition(within(form).getByText('Tags')) & FOLLOWING,
    ).toBeTruthy();
    await userEvent.click(debited);
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));

    await userEvent.click(await screen.findByRole('button', { name: /Timbres\s*\(Débitée\)/u }));
    expect(await debitedAt()).toBe(new Date().toISOString());
    await userEvent.click(await screen.findByRole('switch', { name: 'Débité du compte' }));
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));

    await waitFor(async () => {
      expect(await debitedAt()).toBeNull();
    });
  });

  it('changes a transaction, then deletes it once confirmed', async () => {
    const { accountant } = renderAccount([transaction({})]);

    await userEvent.click(await screen.findByRole('button', { name: /Timbres/u }));
    const amount = await screen.findByRole('textbox', { name: 'Montant' });
    expect(amount).toHaveValue('10');
    await userEvent.clear(amount);
    await userEvent.type(amount, '12,30');
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await userEvent.click(await screen.findByRole('button', { name: /Timbres.*-12,30/u }));

    await userEvent.click(await screen.findByRole('button', { name: 'Supprimer l’opération' }));
    const dialog = await screen.findByRole('alertdialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Supprimer' }));

    expect(await screen.findByText('Aucune opération sur cette période.')).toBeInTheDocument();
    // The opening transaction stays.
    expect((await accountant.getAccount(USER, 'current'))?.transactions).toEqual([
      mockOpening(10_000),
    ]);
  });

  it('renames and deletes the account from its menu', async () => {
    const { router, accountant } = renderAccount();

    await userEvent.click(await screen.findByRole('button', { name: 'Options du compte' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Modifier' }));
    const name = await screen.findByRole('textbox', { name: 'Nom' });
    // Its starting balance never changes.
    expect(screen.queryByRole('textbox', { name: 'Solde de départ' })).not.toBeInTheDocument();
    await userEvent.clear(name);
    await userEvent.type(name, 'Compte joint');
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(await screen.findByText('Compte joint')).toBeInTheDocument();

    await userEvent.click(await screen.findByRole('button', { name: 'Options du compte' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Supprimer' }));
    const dialog = await screen.findByRole('alertdialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Supprimer' }));

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/accounts');
    });
    expect(await screen.findByText('Aucun compte')).toBeInTheDocument();
    expect(await accountant.getAccount(USER, 'current')).toBeNull();
  });

  it('shows the starting balance as an income that cannot be opened', async () => {
    const { handlers } = createAccountantMocks({
      accounts: [mockAccount({ transactions: [mockOpening(10_000, '2026-12-01')] })],
    });
    server.use(...handlers);
    renderAccountantAt('/accounts/current?view=operations');

    const opening = await screen.findByText('Solde de départ');
    expect(opening.closest('li')).toHaveTextContent(
      'Solde de départ (Créditée) (Solde de départ, qui ne se modifie pas)100,00 €',
    );
    expect(screen.queryByRole('button', { name: /Solde de départ/u })).not.toBeInTheDocument();
  });

  it('tells when the account cannot be reached', async () => {
    server.use(...createAccountantMocks().handlers);
    renderAccountantAt('/accounts/missing');

    expect(await screen.findByRole('heading', { name: 'Compte introuvable' })).toBeInTheDocument();
  });
});
