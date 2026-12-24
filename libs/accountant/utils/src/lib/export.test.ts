import type { ExportChoices, Transaction } from './contract.ts';
import {
  countLines,
  exportMonths,
  exportNotes,
  exportRows,
  exportTables,
  monthsOf,
  monthTitle,
} from './export.ts';

const transaction = (changes: Partial<Transaction>): Transaction => ({
  id: 'stamps',
  kind: 'EXPENSE',
  label: 'Stamps',
  amount: 1000,
  currency: 'EUR',
  date: '2026-01-15',
  transferAccount: null,
  recurrenceId: null,
  tags: [],
  opening: false,
  debitedAt: null,
  cardPayment: null,
  createdBy: null,
  createdAt: '2026-12-01T10:00:00.000Z',
  ...changes,
});

const choices = (changes: Partial<ExportChoices> = {}): ExportChoices => ({
  from: '2026-01-12',
  to: '2026-04-24',
  kind: 'ALL',
  tagIds: [],
  ...changes,
});

const LABELS = {
  incomeTitle: 'Entrées',
  openingBalance: 'Solde M-1',
  incomeTotal: 'Sous total entrées',
  expenseTitle: 'Dépenses',
  expenseTotal: 'Sous total CB',
  transferTitle: 'Virements sortants',
  transferTotal: 'Sous total virements',
  grandTotal: 'Total général',
};

/** As the API gives them: latest first. */
const account = {
  transactions: [
    transaction({ id: 'after', label: 'After', date: '2026-04-25' }),
    transaction({ id: 'last', label: 'Last', date: '2026-04-24' }),
    transaction({
      id: 'transfer',
      kind: 'INCOME',
      label: 'Transfer from Savings',
      amount: 3000,
      date: '2026-03-02',
      transferAccount: { id: 'savings', name: 'Savings' },
    }),
    transaction({
      id: 'saving',
      label: 'Transfer to Savings',
      amount: 1000,
      date: '2026-03-03',
      transferAccount: { id: 'savings', name: 'Savings' },
    }),
    transaction({ id: 'second', label: 'Second', amount: 10, date: '2026-01-31' }),
    transaction({ id: 'first', label: 'First', amount: 20, date: '2026-01-31' }),
    transaction({
      id: 'rent',
      label: 'Rent',
      amount: 9000,
      date: '2026-01-12',
      tags: [{ id: 'home', name: 'Home', color: 'RED' }],
    }),
    transaction({ id: 'before', label: 'Before', date: '2026-01-11' }),
    transaction({
      id: 'opening',
      kind: 'INCOME',
      label: 'Opening balance',
      amount: 5000,
      date: '2025-12-01',
      opening: true,
      debitedAt: null,
    }),
  ],
};

const opening = (changes?: Partial<ExportChoices>) =>
  exportMonths(account, choices(changes), 'fr').map(({ openingBalance }) => openingBalance);

describe('monthsOf', () => {
  it.each([
    ['2026-01-12', '2026-04-24', ['2026-01', '2026-02', '2026-03', '2026-04']],
    ['2026-12-01', '2027-02-28', ['2026-12', '2027-01', '2027-02']],
    ['2026-12-31', '2026-12-31', ['2026-12']],
    ['2026-01-31', '2026-02-01', ['2026-01', '2026-02']],
  ])('lists every month from %s to %s', (from, to, months) => {
    expect(monthsOf({ from, to })).toEqual(months);
  });
});

describe('monthTitle', () => {
  it('names a month in the language of the user', () => {
    expect(monthTitle('2027-02', 'fr')).toBe('Février 2027');
    expect(monthTitle('2026-11', 'en')).toBe('November 2026');
  });
});

describe('exportMonths', () => {
  it('puts every transaction of the period in its month, once, from the first day', () => {
    const months = exportMonths(account, choices(), 'fr');

    // The latest month first, as their sheets go.
    expect(months.map(({ title }) => title)).toEqual([
      'Avril 2026',
      'Mars 2026',
      'Février 2026',
      'Janvier 2026',
    ]);
    expect(months[3]?.expenses).toEqual([
      { day: 12, label: 'Rent', amount: 9000 },
      { day: 31, label: 'First', amount: 20 },
      { day: 31, label: 'Second', amount: 10 },
    ]);
    expect(months[2]).toMatchObject({ incomes: [], expenses: [] });
    // Transfers received are incomes; those sent are apart from expenses.
    expect(months[1]).toMatchObject({
      incomes: [{ day: 2, label: 'Transfer from Savings', amount: 3000 }],
      expenses: [],
      transfers: [{ day: 3, label: 'Transfer to Savings', amount: 1000 }],
    });
    expect(countLines(months)).toBe(6);
  });

  it('opens each month on what the account really held, whatever the filters', () => {
    // The rent overdraws the account.
    const balances = [-3030, -5030, -5030, 5000];
    expect(opening()).toEqual(balances);
    expect(opening({ kind: 'INCOME' })).toEqual(balances);
    expect(opening({ tagIds: ['home'] })).toEqual(balances);
  });

  it('keeps the chosen kind and tags only', () => {
    expect(countLines(exportMonths(account, choices({ kind: 'INCOME' }), 'fr'))).toBe(1);
    expect(countLines(exportMonths(account, choices({ kind: 'EXPENSE' }), 'fr'))).toBe(5);
    expect(countLines(exportMonths(account, choices({ tagIds: ['home'] }), 'fr'))).toBe(1);
  });
});

describe('exportNotes', () => {
  it('counts what is still to come, and what the same months leave out', () => {
    expect(exportNotes(account, choices(), '2026-03-01')).toEqual({ upcoming: 3, leftOut: 2 });
    expect(exportNotes(account, choices({ kind: 'INCOME' }), '2026-12-20')).toEqual({
      upcoming: 0,
      leftOut: 7,
    });
  });
});

const MONTH = {
  month: '2026-01',
  title: 'Janvier 2026',
  openingBalance: -500,
  incomes: [{ day: 5, label: 'Salary', amount: 210_000 }],
  expenses: [
    { day: 3, label: 'Groceries', amount: 7556 },
    { day: 8, label: 'Fuel', amount: 6000 },
  ],
  transfers: [{ day: 9, label: 'To Savings', amount: 20_000 }],
};

const cells = (rows: ReturnType<typeof exportRows>) =>
  rows.map((row) => (row === null ? null : [row.day, row.label, row.amount, row.style]));

const titles = (kind: 'INCOME' | 'EXPENSE') =>
  exportTables(MONTH, { kind, labels: LABELS }).map(([title]) => title?.label);

describe('exportRows', () => {
  it('lists the incomes, the expenses and the transfers sent, each with its total, then what is left', () => {
    expect(cells(exportRows(MONTH, { kind: 'ALL', labels: LABELS }))).toEqual([
      [null, 'Entrées', null, 'title'],
      [null, 'Solde M-1', -500, 'line'],
      [5, 'Salary', 210_000, 'line'],
      [null, 'Sous total entrées', 209_500, 'total'],
      null,
      [null, 'Dépenses', null, 'title'],
      [3, 'Groceries', 7556, 'line'],
      [8, 'Fuel', 6000, 'line'],
      [null, 'Sous total CB', 13_556, 'total'],
      null,
      [null, 'Virements sortants', null, 'title'],
      [9, 'To Savings', 20_000, 'line'],
      [null, 'Sous total virements', 20_000, 'total'],
      null,
      ['Total général', null, 175_944, 'grandTotal'],
    ]);
  });

  it('keeps the tables of the kind exported', () => {
    expect(titles('INCOME')).toEqual(['Entrées']);
    expect(titles('EXPENSE')).toEqual(['Dépenses', 'Virements sortants']);
  });

  it('adds up empty tables to nothing', () => {
    const empty = { ...MONTH, incomes: [], expenses: [], transfers: [] };

    expect(exportRows(empty, { kind: 'ALL', labels: LABELS }).at(-1)).toMatchObject({
      amount: -500,
    });
  });
});
