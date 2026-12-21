/** Days without a time, written `2026-12-19`: they compare and sort as text. */

const pad = (value: number) => String(value).padStart(2, '0');

/** The day of a moment in the time zone of the device, e.g. `2026-12-19`. */
export function localDay(moment: Date): string {
  return `${moment.getFullYear()}-${pad(moment.getMonth() + 1)}-${pad(moment.getDate())}`;
}

/** The start of a day in the time zone of the device. */
export function dateOfDay(day: string): Date {
  return new Date(`${day}T00:00:00`);
}

const intlLocale = (locale: string) => (locale === 'en' ? 'en-GB' : locale);

/** A day in full, e.g. "Friday, 4 December", with its year when it is not the current one. */
export function formatDay(day: Date, locale: string, now = new Date()): string {
  return new Intl.DateTimeFormat(intlLocale(locale), {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    ...(day.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }),
  }).format(day);
}

/** A day in short, e.g. "4 Dec". */
export function formatShortDay(day: Date, locale: string): string {
  return new Intl.DateTimeFormat(intlLocale(locale), { day: 'numeric', month: 'short' }).format(
    day,
  );
}
