import { formatCents, parsePaymentAmount, toCents } from './money.ts';

describe('money', () => {
  it('turns euros into whole cents', () => {
    expect(toCents(75.56)).toBe(7556);
    expect(toCents(0.29)).toBe(29);
    expect(toCents(-12.5)).toBe(-1250);
  });

  it('shows cents in euros', () => {
    expect(formatCents(7556, 'fr')).toBe('75,56\u00A0€');
    expect(formatCents(-7556, 'en')).toBe('-€75.56');
  });

  it.each([
    ['12,34 €', 1234],
    ['12,34\u00A0€', 1234],
    ['€12.34', 1234],
    ['EUR 12.34', 1234],
    ['1\u202F234,56\u00A0€', 123_456],
    ['1,234.56 €', 123_456],
    ['1.234.567,8 €', 123_456_780],
    ['1.234 €', 123_400],
    ['12', 1200],
    ['0,05 €', 5],
  ])('reads the amount %j of a payment', (text, cents) => {
    expect(parsePaymentAmount(text)).toBe(cents);
  });

  it.each(['', '€', '0,00 €', '-5,00 €', '$12.34', '12,34 CHF', '12,345,6 €', '99999999,00 €'])(
    'reads no amount in %j',
    (text) => {
      expect(parsePaymentAmount(text)).toBeNull();
    },
  );
});
