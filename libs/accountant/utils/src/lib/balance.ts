import type { AccountDetail, Transaction } from './contract.ts';
import { addDays, isWithin, monthOf, type Period } from './periods.ts';

type Entry = Pick<Transaction, 'kind' | 'amount' | 'date'>;
type Balanced = Pick<AccountDetail, 'initialBalance'> & { transactions: readonly Entry[] };

/** What a transaction adds to its account; negative for an expense. */
export function signedAmount({ kind, amount }: Pick<Entry, 'kind' | 'amount'>): number {
  return kind === 'INCOME' ? amount : -amount;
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

/** The money coming in during the month of `today`: already there, or still to come. */
export function monthIncome(
  transactions: readonly Entry[],
  today: string,
): { received: number; upcoming: number } {
  const month = monthOf(today);
  const income = { received: 0, upcoming: 0 };
  for (const entry of transactions) {
    if (entry.kind === 'INCOME' && isWithin(entry.date, month)) {
      income[isUpcoming(entry, today) ? 'upcoming' : 'received'] += entry.amount;
    }
  }
  return income;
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
