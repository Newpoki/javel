import { AMOUNT_MAX } from './contract.ts';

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

/** Digits, maybe in groups of three, then maybe one or two decimals after another separator. */
const PAYMENT_AMOUNT =
  /^(?<units>\d+|\d{1,3}(?<group>[.,'’])\d{3}(?:\k<group>\d{3})*(?!\k<group>\d))(?:[.,](?<decimals>\d{1,2}))?$/u;

/**
 * The cents of an amount in euros as iOS writes it for the region of the phone, e.g. "12,34 €",
 * "€12.34" or "1 234,56 €"; null when there is none, or for another currency.
 */
export function parsePaymentAmount(text: string): number | null {
  const digits = text.replaceAll(/\s/gu, '').replace(/^(?:€|EUR)|(?:€|EUR)$/iu, '');
  const groups = PAYMENT_AMOUNT.exec(digits)?.groups;
  if (groups === undefined) {
    return null;
  }
  const { units = '', decimals = '' } = groups;
  const cents = Number(units.replaceAll(/\D/gu, '') + decimals.padEnd(2, '0'));
  return cents >= 1 && cents <= AMOUNT_MAX ? cents : null;
}
