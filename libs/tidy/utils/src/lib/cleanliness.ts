import type { Frequency, TidyTask } from './contract.ts';

/** How clean something is: just done, to do before long, to do now. */
export type CleanlinessState = 'shiny' | 'fair' | 'dirty';

export type Cleanliness = {
  /** Part of the time left before the next cleaning, from 1 (just done) to 0 (due). */
  remaining: number;
  state: CleanlinessState;
};

/** At this part of the time left, or less, a task is no longer shiny. */
export const FAIR_FROM = 0.5;
/** At this part of the time left, or less, a task has to be done. */
export const DIRTY_FROM = 0.2;

const HOUR = 60 * 60 * 1000;
const FIXED_UNITS = { HOUR, DAY: 24 * HOUR, WEEK: 7 * 24 * HOUR } as const;

/** `date` some months later, on the last day of the month when it is shorter. */
function addMonths(date: Date, months: number): Date {
  const result = new Date(date);
  result.setUTCDate(1);
  result.setUTCMonth(result.getUTCMonth() + months);
  const lastDay = new Date(
    Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0),
  ).getUTCDate();
  result.setUTCDate(Math.min(date.getUTCDate(), lastDay));
  return result;
}

/** When something last done at `lastDoneAt` has to be done again. */
export function dueAt(lastDoneAt: Date, { every, unit }: Frequency): Date {
  if (unit === 'MONTH' || unit === 'YEAR') {
    return addMonths(lastDoneAt, unit === 'YEAR' ? every * 12 : every);
  }
  return new Date(lastDoneAt.getTime() + every * FIXED_UNITS[unit]);
}

function toCleanliness(remaining: number): Cleanliness {
  if (remaining > FAIR_FROM) {
    return { remaining, state: 'shiny' };
  }
  return { remaining, state: remaining > DIRTY_FROM ? 'fair' : 'dirty' };
}

type Cleaned = Pick<TidyTask, 'lastDoneAt' | 'frequency'>;

function remainingOf({ lastDoneAt, frequency }: Cleaned, now: Date): number {
  const start = new Date(lastDoneAt);
  const due = dueAt(start, frequency).getTime();
  const remaining = (due - now.getTime()) / (due - start.getTime());
  return Math.min(1, Math.max(0, remaining));
}

/** How clean a task is at `now`. */
export function taskCleanliness(task: Cleaned, now: Date): Cleanliness {
  return toCleanliness(remainingOf(task, now));
}

/** How clean a room is: the average of its tasks; null when it has none. */
export function roomCleanliness(tasks: readonly Cleaned[], now: Date): Cleanliness | null {
  if (tasks.length === 0) {
    return null;
  }
  const total = tasks.reduce((sum, task) => sum + remainingOf(task, now), 0);
  return toCleanliness(total / tasks.length);
}
