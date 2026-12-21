import type { TransactionKind } from './contract.ts';
import { recurringExpenses } from './recurring-expenses.ts';

const PERIOD = { from: '2026-12-01', to: '2026-12-31' };
const entry = (
  kind: TransactionKind,
  amount: number,
  date: string,
  recurrenceId: string | null = null,
) => ({ kind, amount, date, recurrenceId });

describe('recurringExpenses', () => {
  it('adds up what recurrences spent over the period apart from the rest', () => {
    expect(
      recurringExpenses(
        [
          entry('EXPENSE', 89_000, '2026-12-05', 'rent'),
          // A transfer to the savings every month, then one more.
          entry('EXPENSE', 20_000, '2026-12-28', 'savings'),
          entry('EXPENSE', 5000, '2026-12-12'),
          entry('EXPENSE', 4520, '2026-12-14'),
          entry('INCOME', 250_000, '2026-12-01', 'pay'),
          entry('INCOME', 3000, '2026-12-02'),
          entry('EXPENSE', 89_000, '2026-11-05', 'rent'),
          entry('EXPENSE', 700, '2027-01-01'),
        ],
        PERIOD,
      ),
    ).toEqual({ recurring: 109_000, oneOff: 9520 });
  });

  it('gives nothing when nothing was spent', () => {
    expect(recurringExpenses([entry('INCOME', 1000, '2026-12-02')], PERIOD)).toEqual({
      recurring: 0,
      oneOff: 0,
    });
  });
});
