import {
  accountBalance,
  balanceOn,
  balanceSeries,
  filteredSeries,
  matchesSearch,
  periodTotal,
  type TransactionFilters,
} from './balance.ts';
import type { TransactionKind } from './contract.ts';

const TODAY = '2026-12-20';
const tagged = (kind: TransactionKind, amount: number, date: string, ...tagIds: string[]) => ({
  kind,
  amount,
  date,
  tags: tagIds.map((id) => ({ id })),
});
const entry = (kind: TransactionKind, amount: number, date: string) => ({ kind, amount, date });

describe('balanceOn', () => {
  it('counts what moved up to the day, included, and nothing after', () => {
    const account = {
      transactions: [
        // The opening transaction.
        entry('INCOME', 10_000, '2025-01-01'),
        entry('INCOME', 200_000, '2026-12-21'),
        entry('EXPENSE', 7556, TODAY),
        entry('INCOME', 1000, '2026-12-19'),
      ],
    };

    expect(balanceOn(account, TODAY)).toBe(3444);
    expect(balanceOn(account, '2026-12-21')).toBe(203_444);
    expect(balanceOn(account, '2026-01-01')).toBe(10_000);
  });

  it('may be negative', () => {
    const transactions = [entry('EXPENSE', 500, TODAY)];

    expect(balanceOn({ transactions }, TODAY)).toBe(-500);
  });

  it('adds cents exactly', () => {
    const transactions = Array.from({ length: 10 }, () => entry('INCOME', 10, TODAY));

    expect(balanceOn({ transactions }, TODAY)).toBe(100);
  });
});

describe('balanceSeries', () => {
  const account = {
    transactions: [
      // The opening transaction.
      entry('INCOME', 100, '2025-01-01'),
      entry('INCOME', 50, '2026-12-22'),
      entry('EXPENSE', 30, '2026-12-19'),
      entry('INCOME', 10, '2026-12-19'),
      entry('INCOME', 5, '2026-12-01'),
    ],
  };

  it('gives the balance of every day, both lines meeting today', () => {
    expect(balanceSeries(account, { from: '2026-12-18', to: '2026-12-22' }, TODAY)).toEqual([
      { day: '2026-12-18', actual: 105, expected: null, incomes: 0, expenses: 0 },
      { day: '2026-12-19', actual: 85, expected: null, incomes: 10, expenses: 30 },
      { day: '2026-12-20', actual: 85, expected: 85, incomes: 0, expenses: 0 },
      { day: '2026-12-21', actual: null, expected: 85, incomes: 0, expenses: 0 },
      { day: '2026-12-22', actual: null, expected: 135, incomes: 50, expenses: 0 },
    ]);
  });

  it('expects nothing in a period ending today', () => {
    const points = balanceSeries(account, { from: '2026-12-19', to: TODAY }, TODAY);

    expect(points.map(({ expected }) => expected)).toEqual([null, null]);
  });

  it('starts from the initial balance before the first transaction', () => {
    const points = balanceSeries(account, { from: '2026-11-01', to: '2026-11-02' }, TODAY);

    expect(points.map(({ actual }) => actual)).toEqual([100, 100]);
  });
});

describe('periodTotal', () => {
  it('adds up a kind over the period, its ends included, telling what is to come', () => {
    const transactions = [
      entry('EXPENSE', 1000, '2027-01-01'),
      entry('EXPENSE', 7, '2026-12-31'),
      entry('INCOME', 50, TODAY),
      entry('EXPENSE', 30, TODAY),
      entry('EXPENSE', 10, '2026-12-01'),
      entry('EXPENSE', 1000, '2026-11-30'),
    ];
    const period = { from: '2026-12-01', to: '2026-12-31' };

    expect(periodTotal(transactions, 'EXPENSE', period, TODAY)).toEqual({ total: 47, upcoming: 7 });
    expect(periodTotal(transactions, 'INCOME', period, TODAY)).toEqual({ total: 50, upcoming: 0 });
    expect(periodTotal([], 'INCOME', period, TODAY)).toEqual({ total: 0, upcoming: 0 });
  });
});

describe('filteredSeries', () => {
  const account = {
    transactions: [
      // The opening transaction.
      tagged('INCOME', 100, '2025-01-01'),
      tagged('EXPENSE', 7, '2026-12-21', 'post'),
      tagged('INCOME', 50, TODAY, 'post', 'work'),
      tagged('EXPENSE', 30, TODAY),
      tagged('EXPENSE', 10, '2026-12-19', 'work'),
      tagged('EXPENSE', 1000, '2026-12-01', 'post'),
    ],
  };
  const period = { from: '2026-12-19', to: '2026-12-21' };

  it('is the balance without a filter', () => {
    expect(filteredSeries(account, { kind: 'ALL', tagIds: [] }, period, TODAY)).toEqual(
      balanceSeries(account, period, TODAY),
    );
  });

  it('adds up the transactions of a kind from the start of the period', () => {
    expect(filteredSeries(account, { kind: 'EXPENSE', tagIds: [] }, period, TODAY)).toEqual([
      { day: '2026-12-19', actual: 10, expected: null, incomes: 0, expenses: 10 },
      { day: '2026-12-20', actual: 40, expected: 40, incomes: 0, expenses: 30 },
      { day: '2026-12-21', actual: null, expected: 47, incomes: 0, expenses: 7 },
    ]);
    expect(
      filteredSeries(account, { kind: 'INCOME', tagIds: [] }, period, TODAY).map(
        ({ actual }) => actual,
      ),
    ).toEqual([0, 50, null]);
  });

  it('tells what came in and went out each day among the transactions shown', () => {
    expect(
      filteredSeries(account, { kind: 'ALL', tagIds: ['post'] }, period, TODAY).map(
        ({ incomes, expenses }) => [incomes, expenses],
      ),
    ).toEqual([
      [0, 0],
      [50, 0],
      [0, 7],
    ]);
  });

  const amounts = (filters: TransactionFilters) =>
    filteredSeries(account, filters, period, TODAY).map(
      ({ actual, expected }) => actual ?? expected,
    );

  it('adds up the transactions with any of the tags, expenses being taken off incomes', () => {
    expect(amounts({ kind: 'ALL', tagIds: ['post'] })).toEqual([0, 50, 43]);
    expect(amounts({ kind: 'ALL', tagIds: ['post', 'work'] })).toEqual([-10, 40, 33]);
    expect(amounts({ kind: 'EXPENSE', tagIds: ['post', 'work'] })).toEqual([10, 10, 17]);
  });
});

describe('matchesSearch', () => {
  it('finds a label whatever its accents and case', () => {
    expect(matchesSearch('Électricité EDF', 'electricite')).toBe(true);
    expect(matchesSearch('Courses', 'COUR')).toBe(true);
    expect(matchesSearch('Loyer', 'Lôyer')).toBe(true);
  });

  it('ignores the spaces around what is searched', () => {
    expect(matchesSearch('Netflix', '  flix ')).toBe(true);
  });

  it('matches every label when nothing is searched', () => {
    expect(matchesSearch('Netflix', '')).toBe(true);
    expect(matchesSearch('Netflix', '   ')).toBe(true);
  });

  it('refuses a label that does not hold it', () => {
    expect(matchesSearch('Netflix', 'spotify')).toBe(false);
  });
});

describe('accountBalance', () => {
  const account = {
    transactions: [
      { kind: 'INCOME' as const, amount: 10_000, date: '2026-12-01' },
      { kind: 'EXPENSE' as const, amount: 1000, date: '2026-12-20' },
      { kind: 'EXPENSE' as const, amount: 2000, date: '2026-12-24' },
      { kind: 'INCOME' as const, amount: 500, date: '2026-12-31' },
      { kind: 'EXPENSE' as const, amount: 4000, date: '2027-01-02' },
    ],
  };

  it('counts what is to come up to the end of the month, and tells it apart', () => {
    expect(accountBalance(account, '2026-12-20')).toEqual({
      balance: 7500,
      today: 9000,
      upcomingIncomes: 500,
      upcomingExpenses: 2000,
    });
  });

  it('ends with the month of today', () => {
    expect(accountBalance(account, '2027-01-01')).toMatchObject({
      balance: 3500,
      today: 7500,
      upcomingIncomes: 0,
      upcomingExpenses: 4000,
    });
  });
});
