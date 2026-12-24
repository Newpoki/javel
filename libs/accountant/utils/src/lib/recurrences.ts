/**
 * Months of recurrences: a recurrence adds a transaction, or a transfer, on the same day of every
 * month. Months are written `2026-11`, and worked out without dates, so that no time zone shifts
 * them.
 */

import type { RecurrenceKind } from './contract.ts';

/** The month of a day, e.g. `2026-11` of `2026-11-05`. */
export const monthOfDay = (day: string): string => day.slice(0, 7);

/** The day of the month of a day, e.g. 5 of `2026-11-05`. */
export const dayOfMonth = (day: string): number => Number(day.slice(8, 10));

const partsOf = (month: string) => ({
  year: Number(month.slice(0, 4)),
  index: Number(month.slice(5, 7)),
});

const pad = (value: number, length = 2) => String(value).padStart(length, '0');

/** The month after, e.g. `2027-01` after `2026-12`. */
export function nextMonth(month: string): string {
  const { year, index } = partsOf(month);
  return index === 12 ? `${pad(year + 1, 4)}-01` : `${pad(year, 4)}-${pad(index + 1)}`;
}

/** How many days a month has. */
function lengthOf(month: string): number {
  const { year, index } = partsOf(month);
  if (index === 2) {
    const isLeap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
    return isLeap ? 29 : 28;
  }
  return [4, 6, 9, 11].includes(index) ? 30 : 31;
}

/** The day a recurrence falls on in a month: its day, or the last one of shorter months. */
export function occurrenceDay(month: string, day: number): string {
  return `${month}-${pad(Math.min(day, lengthOf(month)))}`;
}

/** When a recurrence happens, and how far its transactions were already added. */
export type RecurrenceMonths = {
  firstMonth: string;
  /** Its last month; null until it is stopped. */
  lastMonth: string | null;
  /** The last month that it added a transaction for, or skipped; null before its first. */
  generatedThrough: string | null;
};

/**
 * The months that a recurrence still has to add a transaction for, up to `through`, from the first.
 * Those it already went through never come back, even once their transaction is deleted.
 */
export function monthsDue(
  { firstMonth, lastMonth, generatedThrough }: RecurrenceMonths,
  through: string,
): string[] {
  const end = lastMonth !== null && lastMonth < through ? lastMonth : through;
  const months: string[] = [];
  let month =
    generatedThrough !== null && generatedThrough >= firstMonth
      ? nextMonth(generatedThrough)
      : firstMonth;
  for (; month <= end; month = nextMonth(month)) {
    months.push(month);
  }
  return months;
}

/** The month some months later, e.g. `2027-01` 2 months after `2026-11`. */
export function addMonths(month: string, count: number): string {
  const { year, index } = partsOf(month);
  const total = year * 12 + index - 1 + count;
  return `${pad(Math.floor(total / 12), 4)}-${pad((total % 12) + 1)}`;
}

/** How many months go from one to another, both included: 2 from `2026-12` to `2027-01`. */
export function monthCount(first: string, last: string): number {
  const a = partsOf(first);
  const b = partsOf(last);
  return (b.year - a.year) * 12 + b.index - a.index + 1;
}

/** Fourteen hours: the most that a time zone is ahead of UTC. */
const LATEST_OFFSET = 14 * 60 * 60 * 1000;

/**
 * The month it is in the time zone furthest ahead: whatever theirs, users find the transactions of
 * their current month.
 */
export function latestMonth(now: Date): string {
  return new Date(now.getTime() + LATEST_OFFSET).toISOString().slice(0, 7);
}

/**
 * When the transaction of a month is debited: that of the first month as told when the recurrence
 * was created. The next ones are not yet, but for transfers, which are as soon as added, `now`.
 */
export function occurrenceDebitedAt<T extends string | Date>(
  recurrence: { kind: RecurrenceKind; firstMonth: string; debitedAt: T | null },
  month: string,
  now: T,
): T | null {
  if (recurrence.debitedAt === null || month === recurrence.firstMonth) {
    return recurrence.debitedAt;
  }
  return recurrence.kind === 'TRANSFER' ? now : null;
}
