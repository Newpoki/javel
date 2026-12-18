type Digits = { integer: number; decimal: number };

/**
 * Keeps of a typed text what makes a positive number, with a comma or a point: anything else
 * is ignored, as are the digits beyond those accepted.
 */
export function sanitizeDecimal(text: string, { integer, decimal }: Digits): string {
  const pattern = new RegExp(`^\\d{0,${String(integer)}}(?:[.,]\\d{0,${String(decimal)}})?`, 'u');
  return pattern.exec(text.replaceAll(/[^\d.,]/gu, ''))?.[0] ?? '';
}

/** The number typed in a decimal field; null when there is none. */
export function parseDecimal(text: string): number | null {
  const value = Number.parseFloat(text.replace(',', '.'));
  return Number.isNaN(value) ? null : value;
}

/** A number as typed in a decimal field, with the separator of the language. */
export function formatDecimal(value: number | null, locale: string): string {
  return value === null
    ? ''
    : new Intl.NumberFormat(locale, { useGrouping: false, maximumFractionDigits: 3 }).format(value);
}
