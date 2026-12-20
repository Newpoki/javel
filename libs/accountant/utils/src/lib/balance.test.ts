import { balanceOn, balanceSeries, monthIncome } from './balance.ts';
import type { TransactionKind } from './contract.ts';

const TODAY = '2026-12-20';
const entry = (kind: TransactionKind, amount: number, date: string) => ({ kind, amount, date });

describe('balanceOn', () => {
  it('counts what moved up to the day, included, and nothing after', () => {
    const account = {
      initialBalance: 10_000,
      transactions: [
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

    expect(balanceOn({ initialBalance: 0, transactions }, TODAY)).toBe(-500);
  });

  it('adds cents exactly', () => {
    const transactions = Array.from({ length: 10 }, () => entry('INCOME', 10, TODAY));

    expect(balanceOn({ initialBalance: 0, transactions }, TODAY)).toBe(100);
  });
});

describe('monthIncome', () => {
  it('tells what came in this month from what is still to come, expenses aside', () => {
    const transactions = [
      entry('INCOME', 1, '2026-11-30'),
      entry('INCOME', 10, '2026-12-01'),
      entry('INCOME', 100, TODAY),
      entry('EXPENSE', 5, TODAY),
      entry('INCOME', 1000, '2026-12-21'),
      entry('INCOME', 10_000, '2026-12-31'),
      entry('INCOME', 100_000, '2027-01-01'),
    ];

    expect(monthIncome(transactions, TODAY)).toEqual({ received: 110, upcoming: 11_000 });
  });
});

describe('balanceSeries', () => {
  const account = {
    initialBalance: 100,
    transactions: [
      entry('INCOME', 50, '2026-12-22'),
      entry('EXPENSE', 30, '2026-12-19'),
      entry('INCOME', 10, '2026-12-19'),
      entry('INCOME', 5, '2026-12-01'),
    ],
  };

  it('gives the balance of every day, both lines meeting today', () => {
    expect(balanceSeries(account, { from: '2026-12-18', to: '2026-12-22' }, TODAY)).toEqual([
      { day: '2026-12-18', actual: 105, expected: null },
      { day: '2026-12-19', actual: 85, expected: null },
      { day: '2026-12-20', actual: 85, expected: 85 },
      { day: '2026-12-21', actual: null, expected: 85 },
      { day: '2026-12-22', actual: null, expected: 135 },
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
