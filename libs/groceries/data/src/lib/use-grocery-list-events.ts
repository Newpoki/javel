import { groceryListEventSchema } from '@javel/groceries-utils';
import { useLiveEvents, type QueryKey } from '@javel/shared-data';

import { groceryKeys } from './grocery-queries.ts';

/** What to load again when a list changed. */
function keysOf(event: unknown): readonly QueryKey[] {
  const { data } = groceryListEventSchema.safeParse(event);
  return data === undefined ? [] : [groceryKeys.list(data.groceryListId), groceryKeys.lists()];
}

/**
 * Keeps the lists up to date with what others do to those shared, while `enabled`: to enable
 * only when a list on screen is shared.
 */
export function useGroceryListEvents(enabled: boolean): void {
  useLiveEvents({ url: '/api/grocery-lists/events', enabled, allKey: groceryKeys.all, keysOf });
}
