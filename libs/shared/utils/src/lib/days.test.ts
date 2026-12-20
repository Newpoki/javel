import { dateOfDay, formatDay, formatShortDay, localDay } from './days.ts';

describe('days', () => {
  it('are written with padded months and days', () => {
    expect(localDay(new Date(2026, 0, 5))).toBe('2026-01-05');
  });

  it('start at midnight where the user is', () => {
    expect(dateOfDay('2026-01-05')).toEqual(new Date(2026, 0, 5));
  });

  it('show their year when it is not the current one', () => {
    const now = new Date(2026, 11, 20);

    expect(formatDay(new Date(2026, 11, 4), 'en', now)).toBe('Friday 4 December');
    expect(formatDay(new Date(2025, 11, 4), 'fr', now)).toBe('jeudi 4 décembre 2025');
    expect(formatShortDay(new Date(2026, 11, 4), 'en')).toBe('4 Dec');
  });
});
