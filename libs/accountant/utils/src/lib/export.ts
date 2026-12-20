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
        expenses: entries
          .filter((entry) => entry.kind === 'EXPENSE' && entry.transferAccount === null)
          .map(toLine),
        transfers: entries
          .filter((entry) => entry.kind === 'EXPENSE' && entry.transferAccount !== null)
          .map(toLine),
      };
    });
}

/** How many transactions are in exported months. */
export function countLines(
  months: readonly Pick<ExportMonth, 'incomes' | 'expenses' | 'transfers'>[],
): number {
  return months.reduce(
    (count, { incomes, expenses, transfers }) =>
      count + incomes.length + expenses.length + transfers.length,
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

/** How a row of a sheet looks. */
export type ExportRowStyle = 'title' | 'line' | 'total' | 'grandTotal';

/** A row of a sheet; null cells are empty. */
export type ExportRow = {
  /** The day of a transaction, or the name of the grand total. */
  day: number | string | null;
  label: string | null;
  /** In cents. */
  amount: number | null;
  style: ExportRowStyle;
};

const sum = (lines: readonly ExportLine[]) =>
  lines.reduce((total, { amount }) => total + amount, 0);

/** A table: its title, its rows, then what they add up to. */
function table(title: string, rows: readonly ExportRow[], total: string, amount: number) {
  return [
    { day: null, label: title, amount: null, style: 'title' as const },
    ...rows,
    { day: null, label: total, amount, style: 'total' as const },
  ];
}

const toRow = (line: ExportLine): ExportRow => ({ ...line, style: 'line' });

/**
 * The tables of the sheet of a month, both previewed and written, from the first day: the incomes
 * below what the account held before, which their total counts, the expenses, then the transfers sent, each with its total,
 * and what is left once all of them are counted. An export of incomes has their table only, one of
 * expenses those of expenses and transfers.
 */
export function exportTables(
  { openingBalance, incomes, expenses, transfers }: ExportMonth,
  { kind, labels }: Pick<ExportBody, 'kind' | 'labels'>,
): ExportRow[][] {
  const tables: ExportRow[][] = [];
  if (kind !== 'EXPENSE') {
    tables.push(
      table(
        labels.incomeTitle,
        [
          { day: null, label: labels.openingBalance, amount: openingBalance, style: 'line' },
          ...incomes.map(toRow),
        ],
        labels.incomeTotal,
        // What was left of the month before counts as money in.
        openingBalance + sum(incomes),
      ),
    );
  }
  if (kind !== 'INCOME') {
    tables.push(
      table(labels.expenseTitle, expenses.map(toRow), labels.expenseTotal, sum(expenses)),
      table(labels.transferTitle, transfers.map(toRow), labels.transferTotal, sum(transfers)),
    );
  }
  if (kind === 'ALL') {
    tables.push([
      {
        day: labels.grandTotal,
        label: null,
        amount: openingBalance + sum(incomes) - sum(expenses) - sum(transfers),
        style: 'grandTotal',
      },
    ]);
  }
  return tables;
}

/** The rows of the sheet of a month: its tables, an empty row between two of them. */
export function exportRows(
  month: ExportMonth,
  options: Pick<ExportBody, 'kind' | 'labels'>,
): (ExportRow | null)[] {
  return exportTables(month, options).flatMap((rows, index) =>
    index === 0 ? rows : [null, ...rows],
  );
}
