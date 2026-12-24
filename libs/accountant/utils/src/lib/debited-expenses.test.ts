import type { TransactionKind } from './contract.ts';
import { debitedExpenses, isDebited } from './debited-expenses.ts';

const TODAY = '2026-12-20';
const DEBITED_AT = '2026-12-20T09:30:00.000Z';

const entry = (
  amount: number,
  date: string,
  debitedAt: string | null = null,
  kind: TransactionKind = 'EXPENSE',
) => ({ kind, amount, date, debitedAt });

describe('isDebited', () => {
  it('is once told, and never before the day of the transaction', () => {
    expect(isDebited({ date: TODAY, debitedAt: DEBITED_AT }, TODAY)).toBe(true);
    expect(isDebited({ date: TODAY, debitedAt: null }, TODAY)).toBe(false);
    expect(isDebited({ date: '2026-12-21', debitedAt: DEBITED_AT }, TODAY)).toBe(false);
  });
});

describe('debitedExpenses', () => {
  const PERIOD = { from: '2026-12-01', to: '2026-12-31' };

  it('adds up and counts the expenses debited over the period, apart from the rest', () => {
    expect(
      debitedExpenses(
        [
          entry(89_000, '2026-12-05', DEBITED_AT),
          entry(1000, '2026-12-20', DEBITED_AT),
          entry(5000, '2026-12-12'),
          // Told to be debited, but still to come.
          entry(20_000, '2026-12-28', DEBITED_AT),
          entry(250_000, '2026-12-01', DEBITED_AT, 'INCOME'),
          entry(3000, '2026-12-02', null, 'INCOME'),
          entry(700, '2026-11-30'),
          entry(700, '2027-01-01', DEBITED_AT),
        ],
        PERIOD,
        TODAY,
      ),
    ).toEqual({ waiting: { total: 25_000, count: 2 }, debited: { total: 90_000, count: 2 } });
  });

  it('gives nothing when nothing was spent', () => {
    const none = { total: 0, count: 0 };

    expect(debitedExpenses([], PERIOD, TODAY)).toEqual({ waiting: none, debited: none });
  });
});
