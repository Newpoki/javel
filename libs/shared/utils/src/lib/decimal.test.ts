import { formatDecimal, parseDecimal, sanitizeDecimal } from './decimal.ts';

describe('decimal fields', () => {
  it('keep only a positive number, with a comma or a point', () => {
    const digits = { integer: 5, decimal: 2 };

    expect(sanitizeDecimal('1,5', digits)).toBe('1,5');
    expect(sanitizeDecimal('12.', digits)).toBe('12.');
    expect(sanitizeDecimal('-3 kg', digits)).toBe('3');
    expect(sanitizeDecimal('1.2.3', digits)).toBe('1.2');
    expect(sanitizeDecimal('1234567,899', digits)).toBe('12345');
    expect(sanitizeDecimal('7,899', digits)).toBe('7,89');
  });

  it('keep the sign of a number that may be negative', () => {
    const digits = { integer: 5, decimal: 2, signed: true };

    expect(sanitizeDecimal('-12,5', digits)).toBe('-12,5');
    expect(sanitizeDecimal('−12', digits)).toBe('-12');
    expect(sanitizeDecimal('1-2', digits)).toBe('12');
    expect(sanitizeDecimal('-', digits)).toBe('-');
    expect(parseDecimal('-12,5')).toBe(-12.5);
    expect(parseDecimal('-')).toBeNull();
  });

  it('read and show numbers with the separator of the language', () => {
    expect(parseDecimal('1,5')).toBe(1.5);
    expect(parseDecimal('1.5')).toBe(1.5);
    expect(parseDecimal('')).toBeNull();
    expect(parseDecimal(',')).toBeNull();
    expect(formatDecimal(1234.5, 'fr')).toBe('1234,5');
    expect(formatDecimal(1.5, 'en')).toBe('1.5');
    expect(formatDecimal(null, 'fr')).toBe('');
  });
});
