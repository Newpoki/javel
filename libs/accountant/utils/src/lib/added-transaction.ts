import type { Transaction } from './contract.ts';

const KEYS = ['id', 'recurrenceId', 'kind', 'label', 'amount', 'date'] as const;

/** What is known of a transaction just added: its id, its recurrence or, for a transfer, the rest. */
export type TransactionMatch = Partial<Pick<Transaction, (typeof KEYS)[number]>>;

/** The transaction just added among those shown: of all that match, the last one created. */
export function findAdded(
  transactions: readonly Transaction[],
  match: TransactionMatch,
): Transaction | undefined {
  let found: Transaction | undefined;
  for (const transaction of transactions) {
    if (
      KEYS.every((key) => match[key] === undefined || match[key] === transaction[key]) &&
      (found === undefined || transaction.createdAt > found.createdAt)
    ) {
      found = transaction;
    }
  }
  return found;
}
