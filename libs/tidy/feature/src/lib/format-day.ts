/** A day in full, e.g. "Friday, 4 December", with its year when it is not the current one. */
export function formatDay(day: Date, locale: string, now = new Date()): string {
  return new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : locale, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    ...(day.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }),
  }).format(day);
}

/** A day in short, e.g. "4 Dec". */
export function formatShortDay(day: Date, locale: string): string {
  return new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : locale, {
    day: 'numeric',
    month: 'short',
  }).format(day);
}
