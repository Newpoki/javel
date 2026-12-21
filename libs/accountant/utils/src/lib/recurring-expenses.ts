import type { Transaction } from './contract.ts';
import { isWithin, type Period } from './periods.ts';

/** What was spent over a period by recurrences, and otherwise. */
export type RecurringExpenses = { recurring: number; oneOff: number };

/**
 * What was spent over a period, those to come included: by recurrences, the transfers they make
 * included, and otherwise, the other transfers included.
 */
export function recurringExpenses(
  transactions: readonly Pick<Transaction, 'kind' | 'amount' | 'date' | 'recurrenceId'>[],
  period: Period,
): RecurringExpenses {
  const totals = { recurring: 0, oneOff: 0 };
  for (const { kind, amount, date, recurrenceId } of transactions) {
    if (kind === 'EXPENSE' && isWithin(date, period)) {
      totals[recurrenceId === null ? 'oneOff' : 'recurring'] += amount;
    }
  }
  return totals;
}
