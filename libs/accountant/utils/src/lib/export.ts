import { balanceOn, matchesFilters } from './balance.ts';
import type {
  AccountDetail,
  ExportBody,
  ExportChoices,
  ExportLine,
  ExportMonth,
  Transaction,
} from './contract.ts';
import { addDays, isWithin, monthOf, type Period } from './periods.ts';

/** The month of a day, e.g. `2026-11`. */
const monthKey = (day: string) => day.slice(0, 7);
const firstDay = (month: string) => `${month}-01`;

/** The months that a period touches, even partly, from the first. */
export function monthsOf({ from, to }: Period): string[] {
  const months: string[] = [];
  for (let day = firstDay(monthKey(from)); day <= to; day = addDays(monthOf(day).to, 1)) {
    months.push(monthKey(day));
  }
  return months;
}

/** The name of a month, capitalised as a title, e.g. "Novembre 2026". */
export function monthTitle(month: string, locale: string): string {
  const name = new Intl.DateTimeFormat(locale, {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${firstDay(month)}T00:00:00Z`));
  return `${name.charAt(0).toLocaleUpperCase(locale)}${name.slice(1)}`;
}

const toLine = ({ date, label, amount }: Transaction): ExportLine => ({
  day: Number(date.slice(8)),
  label,
  amount,
});

/**
 * What to export of an account, month by month, the latest first: the chosen transactions, from the
 * first day, and what the account really held before each month, whatever the filters.
 */
export function exportMonths(
  account: Pick<AccountDetail, 'initialBalance' | 'transactions'>,
  { from, to, kind, tagIds }: ExportChoices,
  locale: string,
): ExportMonth[] {
  // Kept latest first: those of a day go from the first one added.
  const chosen = account.transactions
    .filter(
      (entry) => isWithin(entry.date, { from, to }) && matchesFilters(entry, { kind, tagIds }),
    )
    .toReversed()
    .toSorted((a, b) => (a.date === b.date ? 0 : a.date < b.date ? -1 : 1));

  return monthsOf({ from, to })
    .toReversed()
    .map((month) => {
      const entries = chosen.filter(({ date }) => monthKey(date) === month);
      return {
        month,
        title: monthTitle(month, locale),
        openingBalance: balanceOn(account, addDays(firstDay(month), -1)),
        incomes: entries.filter((entry) => entry.kind === 'INCOME').map(toLine),
        expenses: entries.filter((entry) => entry.kind === 'EXPENSE').map(toLine),
      };
    });
}

/** How many transactions are in exported months. */
export function countLines(months: readonly Pick<ExportMonth, 'incomes' | 'expenses'>[]): number {
  return months.reduce(
    (count, { incomes, expenses }) => count + incomes.length + expenses.length,
    0,
  );
}

/** How many transactions an export still to come has, and how many it leaves out of its months. */
export function exportNotes(
  { transactions }: Pick<AccountDetail, 'transactions'>,
  { from, to, kind, tagIds }: ExportChoices,
  today: string,
): { upcoming: number; leftOut: number } {
  const isChosen = (entry: Transaction) =>
    isWithin(entry.date, { from, to }) && matchesFilters(entry, { kind, tagIds });
  const wholeMonths = { from: monthOf(from).from, to: monthOf(to).to };
  return {
    upcoming: transactions.filter((entry) => entry.date > today && isChosen(entry)).length,
    leftOut: transactions.filter((entry) => isWithin(entry.date, wholeMonths) && !isChosen(entry))
      .length,
  };
}

/** A row of a sheet; null cells are empty. */
export type ExportRow = {
  day: number | null;
  label: string | null;
  /** In cents. */
  amount: number | null;
  isTotal: boolean;
};

const BLANK_ROW: ExportRow = { day: null, label: null, amount: null, isTotal: false };

const toRow = (line: ExportLine): ExportRow => ({ ...line, isTotal: false });

/**
 * The rows of the sheet of a month, both previewed and written: the incomes, below what the account
 * held before, then the expenses, above what they add up to.
 */
export function exportRows(
  { openingBalance, incomes, expenses }: ExportMonth,
  labels: ExportBody['labels'],
): ExportRow[] {
  return [
    { ...BLANK_ROW, label: labels.openingBalance, amount: openingBalance },
    ...incomes.map(toRow),
    BLANK_ROW,
    ...expenses.map(toRow),
    {
      day: null,
      label: labels.expenseTotal,
      amount: expenses.reduce((total, { amount }) => total + amount, 0),
      isTotal: true,
    },
  ];
}
