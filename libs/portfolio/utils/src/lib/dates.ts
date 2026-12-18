import type { PortfolioLocale } from './pages.ts';

/** Formats a day (`2026-12-18`) in a language, the same wherever the page is rendered. */
export function formatDay(
  day: string,
  locale: PortfolioLocale,
  options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', year: 'numeric' },
): string {
  return new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' }).format(
    new Date(`${day}T00:00:00Z`),
  );
}
