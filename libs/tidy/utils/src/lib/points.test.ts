import { earnsPoints, pointsAgainAt } from './points.ts';

describe('pointsAgainAt', () => {
  it.each([
    { every: 1, unit: 'WEEK', expected: '2026-12-04T12:00:00.000Z' },
    { every: 2, unit: 'HOUR', expected: '2026-12-01T01:00:00.000Z' },
    { every: 1, unit: 'MONTH', expected: '2026-12-16T12:00:00.000Z' },
  ] as const)('waits for half of the frequency: $every $unit', ({ every, unit, expected }) => {
    const earnedAt = new Date('2026-12-01T00:00:00.000Z');

    expect(pointsAgainAt(earnedAt, { every, unit }).toISOString()).toBe(expected);
  });
});

describe('earnsPoints', () => {
  const pointsFrom = '2026-12-10T00:00:00.000Z';

  it.each([
    { doneAt: '2026-12-10T00:00:00.000Z', lastDoneAt: '2026-12-01T00:00:00.000Z', earns: true },
    { doneAt: '2026-12-09T23:59:59.000Z', lastDoneAt: '2026-12-01T00:00:00.000Z', earns: false },
    // A correction.
    { doneAt: '2026-12-11T00:00:00.000Z', lastDoneAt: '2026-12-12T00:00:00.000Z', earns: false },
  ])('tells that $doneAt after $lastDoneAt earns: $earns', ({ doneAt, lastDoneAt, earns }) => {
    expect(earnsPoints({ pointsFrom, lastDoneAt }, new Date(doneAt))).toBe(earns);
  });
});
