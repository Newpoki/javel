import { dateOfDay, localDay } from '@javel/shared-utils/days';

/** Days from one to another, both included. */
export type Period = { from: string; to: string };

/** The periods offered to look at an account, from the shortest. */
export const PERIOD_PRESETS = [
  'month',
  'oneWeek',
  'twoWeeks',
  'threeMonths',
  'sixMonths',
  'oneYear',
] as const;
export type PeriodPreset = (typeof PERIOD_PRESETS)[number];

/** The day some days later, or earlier. */
export function addDays(day: string, count: number): string {
  const date = dateOfDay(day);
  date.setDate(date.getDate() + count);
  return localDay(date);
}

/** The same day some months earlier, or the last one of that month when it is shorter. */
function monthsBefore(day: string, count: number): string {
  const date = dateOfDay(day);
  const lastDay = new Date(date.getFullYear(), date.getMonth() - count + 1, 0);
  return localDay(
    new Date(
      lastDay.getFullYear(),
      lastDay.getMonth(),
      Math.min(date.getDate(), lastDay.getDate()),
    ),
  );
}

/** The whole month of a day, to come included. */
export function monthOf(day: string): Period {
  const date = dateOfDay(day);
  return {
    from: localDay(new Date(date.getFullYear(), date.getMonth(), 1)),
    to: localDay(new Date(date.getFullYear(), date.getMonth() + 1, 0)),
  };
}

/** When each preset starts; all but the current month end today. */
const PRESET_STARTS: Record<Exclude<PeriodPreset, 'month'>, (today: string) => string> = {
  oneWeek: (today) => addDays(today, -6),
  twoWeeks: (today) => addDays(today, -13),
  threeMonths: (today) => monthsBefore(today, 3),
  sixMonths: (today) => monthsBefore(today, 6),
  oneYear: (today) => monthsBefore(today, 12),
};

/** The days of a preset: the current month, or the time up to today. */
export function presetPeriod(preset: PeriodPreset, today: string): Period {
  return preset === 'month' ? monthOf(today) : { from: PRESET_STARTS[preset](today), to: today };
}

export function isWithin(day: string, { from, to }: Period): boolean {
  return day >= from && day <= to;
}
