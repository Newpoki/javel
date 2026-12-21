/** The whole number of cents of an amount in euros, e.g. 7556 for 75.56. */
export function toCents(euros: number): number {
  return Math.round(euros * 100);
}

/** The amount in euros of a number of cents, to fill a field. */
export function toEuros(cents: number): number {
  return cents / 100;
}

/** A number of cents as an amount in euros, e.g. "75,56 €". */
export function formatCents(
  cents: number,
  locale: string,
  options: Intl.NumberFormatOptions = {},
): string {
  return new Intl.NumberFormat(locale === 'en' ? 'en-GB' : locale, {
    style: 'currency',
    currency: 'EUR',
    ...options,
  }).format(toEuros(cents));
}
