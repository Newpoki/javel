import type { Tag } from './contract.ts';

/** Finds the tag of a name, whatever its case; undefined when there is none. */
export function findTagByName<T extends Pick<Tag, 'name'>>(
  tags: readonly T[],
  name: string,
): T | undefined {
  const key = name.trim().toLowerCase();
  return tags.find((tag) => tag.name.toLowerCase() === key);
}

/** Tags in the order they are listed: by name. */
export function sortTags<T extends Pick<Tag, 'name'>>(tags: readonly T[]): T[] {
  return tags.toSorted((a, b) => a.name.localeCompare(b.name));
}
