import type { Transaction, TransactionKind } from './contract.ts';
import { addDays, isWithin, monthOf, type Period } from './periods.ts';

type Entry = Pick<Transaction, 'kind' | 'amount' | 'date'>;
type Balanced = { transactions: readonly Entry[] };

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
export function balanceOn({ transactions }: Balanced, day: string): number {
  return transactions.reduce(
    (balance, entry) => (entry.date <= day ? balance + signedAmount(entry) : balance),
    0,
  );
}

/** The day up to which the balance counts transactions: the last one of the current month. */
export function balanceDay(today: string): string {
  return monthOf(today).to;
}

/** What an account holds, and how much of it has not moved yet. */
export type AccountBalance = {
  /**
   * At the end of the current month: what is still to come by then is already spoken for, so it
   * counts.
   */
  balance: number;
  /** At the end of today, without what is to come. */
  today: number;
  /** What is to come up to the end of the month, both positive. */
  upcomingIncomes: number;
  upcomingExpenses: number;
};

/** The balance of an account, and what it holds today beside what is to come this month. */
export function accountBalance(account: Balanced, today: string): AccountBalance {
  const upcoming = account.transactions.filter((entry) =>
    isWithin(entry.date, { from: addDays(today, 1), to: balanceDay(today) }),
  );
  const sum = (kind: TransactionKind) =>
    upcoming
      .filter((entry) => entry.kind === kind)
      .reduce((total, { amount }) => total + amount, 0);
  return {
    balance: balanceOn(account, balanceDay(today)),
    today: balanceOn(account, today),
    upcomingIncomes: sum('INCOME'),
    upcomingExpenses: sum('EXPENSE'),
  };
}

/** The balance at the end of a day: the real one up to today, then the one expected. */
export type BalancePoint = {
  day: string;
  actual: number | null;
  /** Starts from today, so that both lines meet; null in periods without any day to come. */
  expected: number | null;
  /** What came in that day, and what went out, both positive. */
  incomes: number;
  expenses: number;
};

/** What came in and what went out each day, by day. */
function dayTotals(entries: readonly Entry[]) {
  const totals = new Map<string, { incomes: number; expenses: number }>();
  for (const { kind, amount, date } of entries) {
    const total = totals.get(date) ?? { incomes: 0, expenses: 0 };
    totals.set(date, {
      incomes: total.incomes + (kind === 'INCOME' ? amount : 0),
      expenses: total.expenses + (kind === 'EXPENSE' ? amount : 0),
    });
  }
  return totals;
}

/** How the balance of an account goes, day after day, over a period. */
export function balanceSeries(
  account: Balanced,
  { from, to }: Period,
  today: string,
): BalancePoint[] {
  const totals = dayTotals(account.transactions);
  const points: BalancePoint[] = [];
  let balance = balanceOn(account, addDays(from, -1));
  for (let day = from; day <= to; day = addDays(day, 1)) {
    const { incomes, expenses } = totals.get(day) ?? { incomes: 0, expenses: 0 };
    balance += incomes - expenses;
    points.push({
      day,
      actual: day <= today ? balance : null,
      expected: to > today && day >= today ? balance : null,
      incomes,
      expenses,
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

/** Which kinds of transactions to look at: all of them, or one. */
export const KIND_FILTERS = ['ALL', 'INCOME', 'EXPENSE'] as const;
export type KindFilter = (typeof KIND_FILTERS)[number];

/** Which transactions to look at, over a period. */
export type TransactionFilters = {
  kind: KindFilter;
  /** Those with any of these tags; every transaction when empty. */
  tagIds: readonly string[];
};

type Tagged = { tags: readonly { id: string }[] };

export function matchesTags({ tags }: Tagged, tagIds: readonly string[]): boolean {
  return tagIds.length === 0 || tags.some(({ id }) => tagIds.includes(id));
}

export function matchesFilters(
  transaction: Tagged & { kind: TransactionKind },
  { kind, tagIds }: TransactionFilters,
): boolean {
  return (kind === 'ALL' || transaction.kind === kind) && matchesTags(transaction, tagIds);
}

/** A text as searched: without accents, case or spaces around it. */
function searchKey(text: string): string {
  return text
    .normalize('NFD')
    .replaceAll(/\p{Diacritic}/gu, '')
    .toLocaleLowerCase()
    .trim();
}

/** Whether a label holds what is searched, whatever its accents and case; any does for nothing. */
export function matchesSearch(label: string, query: string): boolean {
  return searchKey(label).includes(searchKey(query));
}

/**
 * What to draw over a period: the balance of the account or, once filtered, as a part of the
 * transactions makes no balance, what they add up to since the period started. Expenses then only
 * count as negative when there are incomes beside them.
 */
export function filteredSeries(
  account: { transactions: readonly (Entry & Tagged)[] },
  filters: TransactionFilters,
  period: Period,
  today: string,
): BalancePoint[] {
  if (filters.kind === 'ALL' && filters.tagIds.length === 0) {
    return balanceSeries(account, period, today);
  }
  const shown = account.transactions.filter(
    (entry) => matchesFilters(entry, filters) && isWithin(entry.date, period),
  );
  const transactions = shown.map(({ kind, amount, date }) => ({
    kind: filters.kind === 'ALL' ? kind : ('INCOME' as const),
    amount,
    date,
  }));
  // What came in and went out each day, whatever the line adds up.
  const totals = dayTotals(shown);
  return balanceSeries({ transactions }, period, today).map((point) => ({
    ...point,
    ...(totals.get(point.day) ?? { incomes: 0, expenses: 0 }),
  }));
}
