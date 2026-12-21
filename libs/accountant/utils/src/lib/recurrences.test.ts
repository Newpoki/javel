import {
  addMonths,
  latestMonth,
  monthCount,
  monthsDue,
  nextMonth,
  occurrenceDay,
} from './recurrences.ts';

describe('recurrences', () => {
  it('go from one month to the next, across years', () => {
    expect(nextMonth('2026-11')).toBe('2026-12');
    expect(nextMonth('2026-12')).toBe('2027-01');
    expect(nextMonth('2026-09')).toBe('2026-10');
  });

  it('fall on the last day of shorter months', () => {
    expect(occurrenceDay('2026-12', 31)).toBe('2026-12-31');
    expect(occurrenceDay('2026-11', 31)).toBe('2026-11-30');
    expect(occurrenceDay('2027-02', 30)).toBe('2027-02-28');
    expect(occurrenceDay('2028-02', 31)).toBe('2028-02-29');
    expect(occurrenceDay('2100-02', 29)).toBe('2100-02-28');
    expect(occurrenceDay('2000-02', 29)).toBe('2000-02-29');
    expect(occurrenceDay('2027-01', 5)).toBe('2027-01-05');
  });

  it('are due from their first month up to the one asked', () => {
    const recurrence = { firstMonth: '2026-10', lastMonth: null, generatedThrough: null };

    expect(monthsDue(recurrence, '2027-01')).toEqual(['2026-10', '2026-11', '2026-12', '2027-01']);
    expect(monthsDue(recurrence, '2026-10')).toEqual(['2026-10']);
    expect(monthsDue(recurrence, '2026-09')).toEqual([]);
  });

  it('are never due again for the months already gone through', () => {
    const recurrence = { firstMonth: '2026-10', lastMonth: null, generatedThrough: '2026-11' };

    expect(monthsDue(recurrence, '2027-01')).toEqual(['2026-12', '2027-01']);
    expect(monthsDue(recurrence, '2026-11')).toEqual([]);
  });

  it('end with their last month', () => {
    expect(
      monthsDue({ firstMonth: '2026-10', lastMonth: '2026-11', generatedThrough: null }, '2027-01'),
    ).toEqual(['2026-10', '2026-11']);
    expect(
      monthsDue(
        { firstMonth: '2026-10', lastMonth: '2026-11', generatedThrough: '2026-11' },
        '2027-01',
      ),
    ).toEqual([]);
  });

  it('count months, across years', () => {
    expect(addMonths('2026-11', 0)).toBe('2026-11');
    expect(addMonths('2026-11', 2)).toBe('2027-01');
    expect(addMonths('2026-11', 23)).toBe('2028-10');
    expect(monthCount('2026-11', '2026-11')).toBe(1);
    expect(monthCount('2026-11', '2028-10')).toBe(24);
  });

  it('take the month of the time zone furthest ahead', () => {
    expect(latestMonth(new Date('2026-12-31T09:59:00Z'))).toBe('2026-12');
    expect(latestMonth(new Date('2026-12-31T10:00:00Z'))).toBe('2027-01');
  });
});
