/** The time of a moment, e.g. "09:05". */
export function formatTime(moment: Date, locale: string): string {
  return new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : locale, {
    hour: '2-digit',
    minute: '2-digit',
  }).format(moment);
}

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** How far a moment to come is, rounded up, e.g. "in 3 days". */
export function formatTimeUntil(moment: Date, locale: string, now: Date): string {
  const left = moment.getTime() - now.getTime();
  const format = new Intl.RelativeTimeFormat(locale);
  if (left >= DAY) {
    return format.format(Math.ceil(left / DAY), 'day');
  }
  return left >= HOUR
    ? format.format(Math.ceil(left / HOUR), 'hour')
    : format.format(Math.ceil(left / MINUTE), 'minute');
}
