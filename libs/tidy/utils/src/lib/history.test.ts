import { DIFFICULTY_POINTS, type HistoryEntry } from './contract.ts';
import { groupHistory, localDay } from './history.ts';

const ada = { id: 'ada', name: 'Ada', image: null };
const grace = { id: 'grace', name: 'Grace', image: null };
const named = (name: string) => ({ fr: name, en: name });

let id = 0;
const entry = (
  doneAt: Date,
  room: string,
  task: string,
  doneBy: HistoryEntry['doneBy'] = ada,
  roomId: string | null = room,
  house: HistoryEntry['house'] = { id: 'home', name: 'Home' },
  difficulty: HistoryEntry['difficulty'] = 'EASY',
): HistoryEntry => ({
  id: String(++id),
  taskName: named(task),
  difficulty,
  points: DIFFICULTY_POINTS[difficulty],
  roomId,
  roomName: named(room),
  house,
  doneAt: doneAt.toISOString(),
  doneBy,
  canDelete: true,
});

/** Something done in the kitchen of a deleted house. */
const inHouse = (name: string) =>
  entry(new Date(2026, 11, 19, 12), 'Kitchen', 'Dust', ada, null, { id: null, name });

describe('groupHistory', () => {
  it('groups by day, person and room, counting what was done twice', () => {
    const days = groupHistory([
      entry(new Date(2026, 11, 19, 12), 'Office', 'Dust'),
      entry(new Date(2026, 11, 19, 11), 'Kitchen', 'Sink', grace),
      entry(new Date(2026, 11, 19, 10), 'Kitchen', 'Dust'),
      entry(new Date(2026, 11, 19, 9), 'Office', 'Dust'),
      entry(new Date(2026, 11, 13, 9), 'Office', 'Desk'),
    ]);

    expect(
      days.map(({ day, people }) => [
        day,
        people.map(({ key, rooms }) => [
          key,
          rooms.map(({ name, tasks }) => [
            name.en,
            tasks.map((task) => `${task.name.en} ${String(task.count)}`),
          ]),
        ]),
      ]),
    ).toEqual([
      [
        '2026-12-19',
        [
          [
            'ada',
            [
              ['Office', ['Dust 2']],
              ['Kitchen', ['Dust 1']],
            ],
          ],
          ['grace', [['Kitchen', ['Sink 1']]]],
        ],
      ],
      ['2026-12-13', [['ada', [['Office', ['Desk 1']]]]]],
    ]);
  });

  it('gives the last time of what was done twice', () => {
    const last = entry(new Date(2026, 11, 19, 12), 'Office', 'Dust');
    const [day] = groupHistory([last, entry(new Date(2026, 11, 19, 9), 'Office', 'Dust')]);

    expect(day?.people[0]?.rooms[0]?.tasks).toMatchObject([{ count: 2, latest: last }]);
  });

  it('keeps the difficulties apart, adding up the points', () => {
    const at = new Date(2026, 11, 19, 12);
    const home = { id: 'home', name: 'Home' };
    const [day] = groupHistory([
      entry(at, 'Office', 'Dust', ada, 'office', home, 'MEDIUM'),
      entry(at, 'Office', 'Dust', ada, 'office', home, 'HARD'),
      entry(at, 'Office', 'Dust', ada, 'office', home, 'HARD'),
    ]);

    expect(day?.people[0]?.rooms[0]?.tasks).toMatchObject([
      { difficulty: 'MEDIUM', count: 1, points: 2 },
      { difficulty: 'HARD', count: 2, points: 6 },
    ]);
  });

  it('splits the days at midnight where the user is', () => {
    const days = groupHistory([
      entry(new Date(2026, 11, 19, 0, 1), 'Office', 'Dust'),
      entry(new Date(2026, 11, 18, 23, 59), 'Office', 'Dust'),
    ]);

    expect(days.map(({ day }) => day)).toEqual(['2026-12-19', '2026-12-18']);
  });

  it('keeps what was done in deleted rooms and by deleted accounts', () => {
    const [day] = groupHistory([
      entry(new Date(2026, 11, 19, 12), 'Office', 'Dust', null, null),
      entry(new Date(2026, 11, 19, 11), 'Attic', 'Dust', null, null),
    ]);

    expect(day?.people).toHaveLength(1);
    expect(day?.people[0]?.rooms.map(({ name }) => name.en)).toEqual(['Office', 'Attic']);
  });
});

describe('the houses of a history', () => {
  it('keeps rooms called the same in two deleted houses apart', () => {
    const [day] = groupHistory([inHouse('Flat'), inHouse('Cabin'), inHouse('Flat')]);

    expect(day?.people[0]?.rooms.map(({ house, tasks }) => [house?.name, tasks[0]?.count])).toEqual(
      [
        ['Flat', 2],
        ['Cabin', 1],
      ],
    );
  });
});

describe('localDay', () => {
  it('pads months and days', () => {
    expect(localDay(new Date(2026, 0, 5))).toBe('2026-01-05');
  });
});
