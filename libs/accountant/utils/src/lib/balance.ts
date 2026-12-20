import type { AccountDetail, Transaction, TransactionKind } from './contract.ts';
import { addDays, isWithin, type Period } from './periods.ts';

type Entry = Pick<Transaction, 'kind' | 'amount' | 'date'>;
type Balanced = Pick<AccountDetail, 'initialBalance'> & { transactions: readonly Entry[] };

/** What a transaction adds to its account; negative for an expense. */
export function signedAmount({ kind, amount }: Pick<Entry, 'kind' | 'amount'>): number {
  return kind === 'INCOME' ? amount : -amount;
}

/** How a transfer is seen from its other account. */
export function oppositeKind(kind: TransactionKind): TransactionKind {
  return kind === 'INCOME' ? 'EXPENSE' : 'INCOME';
}

/** Whether the money of a transaction has not moved yet. */
export function isUpcoming({ date }: Pick<Entry, 'date'>, today: string): boolean {
  return date > today;
}

/** What an account holds at the end of a day. */
export function balanceOn({ initialBalance, transactions }: Balanced, day: string): number {
  return transactions.reduce(
    (balance, entry) => (entry.date <= day ? balance + signedAmount(entry) : balance),
    initialBalance,
  );
}

/** The balance at the end of a day: the real one up to today, then the one expected. */
export type BalancePoint = {
  day: string;
  actual: number | null;
  /** Starts from today, so that both lines meet; null in periods without any day to come. */
  expected: number | null;
};

/** How the balance of an account goes, day after day, over a period. */
export function balanceSeries(
  account: Balanced,
  { from, to }: Period,
  today: string,
): BalancePoint[] {
  const changes = new Map<string, number>();
  for (const entry of account.transactions) {
    changes.set(entry.date, (changes.get(entry.date) ?? 0) + signedAmount(entry));
  }

  const points: BalancePoint[] = [];
  let balance = balanceOn(account, addDays(from, -1));
  for (let day = from; day <= to; day = addDays(day, 1)) {
    balance += changes.get(day) ?? 0;
    points.push({
      day,
      actual: day <= today ? balance : null,
      expected: to > today && day >= today ? balance : null,
    });
  }
  return points;
}

/** What the transactions of a kind add up to over a period, and how much of it is still to come. */
export function periodTotal(
  transactions: readonly Entry[],
  kind: TransactionKind,
  period: Period,
  today: string,
): { total: number; upcoming: number } {
  const sum = (entries: readonly Entry[]) =>
    entries.reduce((total, { amount }) => total + amount, 0);
  const entries = transactions.filter(
    (entry) => entry.kind === kind && isWithin(entry.date, period),
  );
  return {
    total: sum(entries),
    upcoming: sum(entries.filter((entry) => isUpcoming(entry, today))),
  };
}

/** Which transactions to look at: all of them, or those of a kind. */
export const TRANSACTION_FILTERS = ['ALL', 'INCOME', 'EXPENSE'] as const;
export type TransactionFilter = (typeof TRANSACTION_FILTERS)[number];

export function matchesFilter(
  { kind }: { kind: TransactionKind },
  filter: TransactionFilter,
): boolean {
  return filter === 'ALL' || kind === filter;
}

/**
 * What to draw over a period: the balance of the account or, for a kind of transactions, which
 * make no balance alone, how much they add up to since the period started.
 */
export function filteredSeries(
  account: Balanced,
  filter: TransactionFilter,
  period: Period,
  today: string,
): BalancePoint[] {
  if (filter === 'ALL') {
    return balanceSeries(account, period, today);
  }
  const transactions = account.transactions
    .filter((entry) => entry.kind === filter && isWithin(entry.date, period))
    // Expenses add up too.
    .map(({ amount, date }) => ({ kind: 'INCOME' as const, amount, date }));
  return balanceSeries({ initialBalance: 0, transactions }, period, today);
}
