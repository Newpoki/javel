import { isUpcoming } from './balance.ts';
import type { Transaction } from './contract.ts';
import { isWithin, type Period } from './periods.ts';

/**
 * Whether the bank debited a transaction, or credited it. Never before its day, even for a transfer
 * told to be from the start.
 */
export function isDebited(
  transaction: Pick<Transaction, 'date' | 'debitedAt'>,
  today: string,
): boolean {
  return transaction.debitedAt !== null && !isUpcoming(transaction, today);
}

/** What some expenses add up to, and how many they are. */
export type ExpenseShare = { total: number; count: number };

/** What was spent over a period that the bank debited, and what it did not yet. */
export type DebitedExpenses = { waiting: ExpenseShare; debited: ExpenseShare };

/** What the bank debited over a period, and the rest, those to come included; transfers count. */
export function debitedExpenses(
  transactions: readonly Pick<Transaction, 'kind' | 'amount' | 'date' | 'debitedAt'>[],
  period: Period,
  today: string,
): DebitedExpenses {
  const shares = { waiting: { total: 0, count: 0 }, debited: { total: 0, count: 0 } };
  for (const transaction of transactions) {
    if (transaction.kind === 'EXPENSE' && isWithin(transaction.date, period)) {
      const share = shares[isDebited(transaction, today) ? 'debited' : 'waiting'];
      share.total += transaction.amount;
      share.count += 1;
    }
  }
  return shares;
}
