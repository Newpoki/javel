import { formatCents, toCents } from './money.ts';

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
});
