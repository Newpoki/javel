import { monthOf, presetPeriod } from './periods.ts';

describe('periods', () => {
  it('cover whole months, whatever their length', () => {
    expect(monthOf('2026-12-20')).toEqual({ from: '2026-12-01', to: '2026-12-31' });
    expect(monthOf('2028-02-10')).toEqual({ from: '2028-02-01', to: '2028-02-29' });
  });

  it('end today for the presets, but the current month', () => {
    const today = '2026-12-20';

    expect(presetPeriod('month', today)).toEqual({ from: '2026-12-01', to: '2026-12-31' });
    expect(presetPeriod('oneWeek', today)).toEqual({ from: '2026-12-14', to: today });
    expect(presetPeriod('twoWeeks', today)).toEqual({ from: '2026-12-07', to: today });
    expect(presetPeriod('threeMonths', today)).toEqual({ from: '2026-09-20', to: today });
    expect(presetPeriod('sixMonths', today)).toEqual({ from: '2026-06-20', to: today });
    expect(presetPeriod('oneYear', today)).toEqual({ from: '2025-12-20', to: today });
  });

  it('start on the last day of shorter months', () => {
    expect(presetPeriod('threeMonths', '2026-05-31').from).toBe('2026-02-28');
  });
});
