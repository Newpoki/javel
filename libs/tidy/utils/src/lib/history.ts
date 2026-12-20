import type { Difficulty, HistoryEntry, LocalizedName } from './contract.ts';

/** A task done once or several times, as hard each time. */
export type HistoryTask = {
  key: string;
  name: LocalizedName;
  difficulty: Difficulty;
  count: number;
  /** Earned all together. */
  points: number;
  /** The last time. */
  latest: HistoryEntry;
};

/** What was done in a room; a task done several times shows once. */
export type HistoryRoom = {
  key: string;
  name: LocalizedName;
  house: HistoryEntry['house'];
  tasks: HistoryTask[];
};

/** What a person did in a day. */
export type HistoryPerson = {
  key: string;
  person: HistoryEntry['doneBy'];
  rooms: HistoryRoom[];
};

export type HistoryDay = {
  /** The day where the user is, e.g. `2026-12-19`. */
  day: string;
  people: HistoryPerson[];
};

const pad = (value: number) => String(value).padStart(2, '0');

/** The day of a moment in the time zone of the device, e.g. `2026-12-19`. */
export function localDay(moment: Date): string {
  return `${moment.getFullYear()}-${pad(moment.getMonth() + 1)}-${pad(moment.getDate())}`;
}

/** The item of `items` with this key, added when there is none. */
function findOrAdd<T extends { key: string }>(items: T[], key: string, create: () => T): T {
  const existing = items.find((item) => item.key === key);
  if (existing !== undefined) {
    return existing;
  }
  const created = create();
  items.push(created);
  return created;
}

/** Groups a history, latest first, by day, then by person, then by room. */
export function groupHistory(entries: readonly HistoryEntry[]): HistoryDay[] {
  const days: HistoryDay[] = [];
  for (const entry of entries) {
    const { taskName, difficulty, roomId, roomName, house, doneAt, doneBy } = entry;
    const day = localDay(new Date(doneAt));
    let group = days.at(-1);
    if (group?.day !== day) {
      group = { day, people: [] };
      days.push(group);
    }
    const personKey = doneBy?.id ?? '';
    const person = findOrAdd(group.people, personKey, () => ({
      key: personKey,
      person: doneBy,
      rooms: [],
    }));
    const roomKey = roomId ?? [house?.id, house?.name, roomName.fr, roomName.en].join('/');
    const room = findOrAdd(person.rooms, roomKey, () => ({
      key: roomKey,
      name: roomName,
      house,
      tasks: [],
    }));
    const taskKey = `${taskName.fr}/${taskName.en}/${difficulty}`;
    const task = findOrAdd(room.tasks, taskKey, () => ({
      key: taskKey,
      name: taskName,
      difficulty,
      count: 0,
      points: 0,
      latest: entry,
    }));
    task.count += 1;
    task.points += entry.points;
  }
  return days;
}
