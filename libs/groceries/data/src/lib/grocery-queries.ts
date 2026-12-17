import { isHttpError } from '@javel/shared-data';
import {
  infiniteQueryOptions,
  queryOptions,
  useSuspenseInfiniteQuery,
  useSuspenseQuery,
} from '@tanstack/react-query';

import { fetchGroceryList, fetchGroceryListsPage } from './grocery-api.ts';

export const groceryKeys = {
  all: ['groceries'] as const,
  lists: () => [...groceryKeys.all, 'lists'] as const,
  list: (groceryListId: string) => [...groceryKeys.all, 'list', groceryListId] as const,
};

/** Whether a request failed because the list does not exist or is not the user's. */
export function isGroceryListNotFound(error: unknown): boolean {
  return isHttpError(error, 404);
}

/** The grocery lists of the user, newest first, one page at a time. */
export const groceryListsInfiniteQueryOptions = infiniteQueryOptions({
  queryKey: groceryKeys.lists(),
  queryFn: ({ pageParam }) => fetchGroceryListsPage(pageParam),
  initialPageParam: undefined as string | undefined,
  getNextPageParam: (page) => page.nextCursor ?? undefined,
});

/** A grocery list with its products and their history. */
export function groceryListQueryOptions(groceryListId: string) {
  return queryOptions({
    queryKey: groceryKeys.list(groceryListId),
    queryFn: () => fetchGroceryList(groceryListId),
    // A missing list stays missing: no point in asking again.
    retry: (failureCount, error) => !isGroceryListNotFound(error) && failureCount < 1,
  });
}

/** The lists of the user, loaded page after page (the route loader fetched the first one). */
export function useGroceryLists() {
  return useSuspenseInfiniteQuery(groceryListsInfiniteQueryOptions);
}

/** A grocery list, loaded beforehand by its route. */
export function useGroceryList(groceryListId: string) {
  return useSuspenseQuery(groceryListQueryOptions(groceryListId)).data;
}
