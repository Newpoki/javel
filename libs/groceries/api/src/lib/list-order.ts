import type { PageCursor } from '@javel/shared-api';

/** What orders a list among those of a user. */
export type OrderedList = {
  id: string;
  createdAt: Date;
  /** Where the user placed it; null when they never did. */
  position: number | null;
};

const newestFirst = (a: OrderedList, b: OrderedList) =>
  b.createdAt.getTime() - a.createdAt.getTime() || (a.id < b.id ? 1 : -1);

/** The lists as the user sees them: those never placed, newest first, then the others in order. */
export function orderLists<T extends OrderedList>(lists: readonly T[]): T[] {
  return lists.toSorted((a, b) =>
    a.position === null && b.position === null
      ? newestFirst(a, b)
      : (a.position ?? -1) - (b.position ?? -1),
  );
}

/** The ordered lists after the one that `cursor` names. */
export function listsAfter<T extends OrderedList>(
  ordered: readonly T[],
  { date, id }: PageCursor,
): T[] {
  const index = ordered.findIndex((list) => list.id === id);
  if (index !== -1) {
    return ordered.slice(index + 1);
  }
  // It is gone since: goes on as if it had never been placed.
  const gone = { id, createdAt: date, position: null };
  return ordered.filter((list) => list.position !== null || newestFirst(gone, list) < 0);
}

/**
 * The ids to place, in order, for `ids` to be seen in that order. The user may not have loaded all
 * their lists: those after stay after. One that came first meanwhile stays first, never placed.
 */
export function placeLists(ordered: readonly OrderedList[], ids: readonly string[]): string[] {
  const chosen = new Set(ids);
  const known = new Set(ordered.map(({ id }) => id));
  const first = ordered.findIndex(({ id }) => chosen.has(id));
  return [
    ...ids.filter((id) => known.has(id)),
    ...ordered.flatMap(({ id }, index) => (index > first && !chosen.has(id) ? [id] : [])),
  ];
}
