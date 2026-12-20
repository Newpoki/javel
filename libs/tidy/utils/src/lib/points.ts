import { dueAt, FAIR_FROM } from './cleanliness.ts';
import type { Frequency, TidyTask } from './contract.ts';

/**
 * From when a task earns points again, having earned some at `earnedAt`: once it would no longer
 * be shiny. Doing it before is recorded, without points, so that they cannot be earned in a loop.
 */
export function pointsAgainAt(earnedAt: Date, frequency: Frequency): Date {
  const start = earnedAt.getTime();
  const due = dueAt(earnedAt, frequency).getTime();
  return new Date(start + (due - start) * (1 - FAIR_FROM));
}

/** Whether doing a task at `doneAt` earns points; correcting the date of a cleaning never does. */
export function earnsPoints(
  { pointsFrom, lastDoneAt }: Pick<TidyTask, 'pointsFrom' | 'lastDoneAt'>,
  doneAt: Date,
): boolean {
  return doneAt >= new Date(pointsFrom) && doneAt >= new Date(lastDoneAt);
}
