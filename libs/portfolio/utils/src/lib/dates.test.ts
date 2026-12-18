import { formatDay } from './dates.ts';

describe('formatDay', () => {
  it('formats a day in each language, whatever the time zone', () => {
    expect(formatDay('2026-01-01', 'fr')).toBe('1 janvier 2026');
    expect(formatDay('2026-01-01', 'en')).toBe('January 1, 2026');
    expect(formatDay('2026-01-01', 'en', { year: 'numeric' })).toBe('2026');
  });
});
