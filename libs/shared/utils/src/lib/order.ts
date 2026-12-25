import { z } from 'zod';

/** The ids of things that a user put in order, each once. */
export const orderedIdsSchema = z
  .array(z.string().min(1))
  .max(1000)
  .refine((ids) => new Set(ids).size === ids.length);

/** Sorts things as their ids are in `ids`; the others come last, as they were. */
export function sortByIds<T extends { id: string }>(
  items: readonly T[],
  ids: readonly string[],
): T[] {
  const places = new Map(ids.map((id, place) => [id, place]));
  const placeOf = ({ id }: T) => places.get(id) ?? ids.length;
  return items.toSorted((a, b) => placeOf(a) - placeOf(b));
}
