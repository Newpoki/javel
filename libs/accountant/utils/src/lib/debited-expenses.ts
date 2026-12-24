import { isUpcoming } from './balance.ts';
import type { Transaction } from './contract.ts';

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
