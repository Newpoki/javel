import type { Tag, Transaction } from './contract.ts';
import { isWithin, type Period } from './periods.ts';

/** What was spent with a tag, or without any when `tag` is null. */
export type TagExpenses = { tag: Tag | null; total: number };

/**
 * What was spent with each tag over a period, those to come included, the most first. An expense
 * counts for each of its tags. With tags chosen, those only, even when nothing was spent with them;
 * otherwise what was spent without any tag first, then every tag something was spent with.
 */
export function expensesByTag(
  transactions: readonly Pick<Transaction, 'kind' | 'amount' | 'date' | 'tags'>[],
  period: Period,
  /** Every tag of the user, to name those chosen. */
  tags: readonly Tag[],
  tagIds: readonly string[],
): TagExpenses[] {
  const expenses = transactions.filter(
    ({ kind, date }) => kind === 'EXPENSE' && isWithin(date, period),
  );
  const totals = new Map<string, TagExpenses>(
    tags.filter(({ id }) => tagIds.includes(id)).map((tag) => [tag.id, { tag, total: 0 }]),
  );
  let untagged = 0;
  for (const { amount, tags: own } of expenses) {
    if (own.length === 0) {
      untagged += amount;
    }
    for (const tag of own) {
      const counted = totals.get(tag.id);
      if (counted !== undefined) {
        counted.total += amount;
      } else if (tagIds.length === 0) {
        totals.set(tag.id, { tag, total: amount });
      }
    }
  }
  const byTag = [...totals.values()].toSorted(
    (a, b) => b.total - a.total || (a.tag?.name ?? '').localeCompare(b.tag?.name ?? ''),
  );
  return tagIds.length === 0 && untagged > 0 ? [{ tag: null, total: untagged }, ...byTag] : byTag;
}
