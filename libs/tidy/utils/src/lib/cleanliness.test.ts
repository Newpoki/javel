import { dueAt, roomCleanliness, taskCleanliness } from './cleanliness.ts';
import type { Frequency } from './contract.ts';

const START = '2026-12-01T10:00:00.000Z';
const THREE_WEEKS: Frequency = { every: 3, unit: 'WEEK' };
const task = { lastDoneAt: START, frequency: THREE_WEEKS };
const after = (days: number) => new Date(Date.parse(START) + days * 24 * 60 * 60 * 1000);

describe('dueAt', () => {
  it.each([
    [START, { every: 5, unit: 'HOUR' }, '2026-12-01T15:00:00.000Z'],
    [START, { every: 2, unit: 'DAY' }, '2026-12-03T10:00:00.000Z'],
    ['2026-01-31T10:00:00.000Z', { every: 1, unit: 'MONTH' }, '2026-02-28T10:00:00.000Z'],
    ['2026-11-30T10:00:00.000Z', { every: 3, unit: 'MONTH' }, '2027-02-28T10:00:00.000Z'],
    ['2024-02-29T10:00:00.000Z', { every: 1, unit: 'YEAR' }, '2025-02-28T10:00:00.000Z'],
  ] as const)('from %s, every %o, is %s', (lastDoneAt, frequency, expected) => {
    expect(dueAt(new Date(lastDoneAt), frequency).toISOString()).toBe(expected);
  });
});

describe('taskCleanliness', () => {
  it.each([
    [0, 1, 'shiny'],
    [10.4, 10.6 / 21, 'shiny'],
    [10.5, 0.5, 'fair'],
    [16, 5 / 21, 'fair'],
    [17, 4 / 21, 'dirty'],
    [21, 0, 'dirty'],
    [100, 0, 'dirty'],
  ])('%d days after a task done every three weeks', (days, remaining, state) => {
    const cleanliness = taskCleanliness(task, after(days));

    expect(cleanliness.state).toBe(state);
    expect(cleanliness.remaining).toBeCloseTo(remaining);
  });

  it('is full for a cleaning the clock of the device puts in the future', () => {
    expect(taskCleanliness(task, after(-1)).remaining).toBe(1);
  });
});

describe('roomCleanliness', () => {
  it('is the average of the tasks', () => {
    const due = { ...task, frequency: { every: 1, unit: 'WEEK' } as const };

    const cleanliness = roomCleanliness([task, due], after(7));

    expect(cleanliness?.remaining).toBeCloseTo((2 / 3 + 0) / 2);
    expect(cleanliness?.state).toBe('fair');
  });

  it('is unknown without tasks', () => {
    expect(roomCleanliness([], after(0))).toBeNull();
  });
});
