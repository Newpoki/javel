import type { HistoryPage } from '@javel/tidy-utils';
import {
  infiniteQueryOptions,
  queryOptions,
  useQuery,
  useQueryClient,
  useSuspenseInfiniteQuery,
  useSuspenseQuery,
  type InfiniteData,
} from '@tanstack/react-query';
import { useEffect } from 'react';

import {
  fetchCatalog,
  fetchHistoryDeletion,
  fetchHistoryPage,
  fetchHouses,
  fetchHouseSharing,
  fetchRooms,
} from './tidy-api.ts';

export const tidyKeys = {
  all: ['tidy'] as const,
  houses: () => [...tidyKeys.all, 'houses'] as const,
  sharing: (houseId: string) => [...tidyKeys.houses(), houseId, 'sharing'] as const,
  rooms: () => [...tidyKeys.all, 'rooms'] as const,
  catalog: () => [...tidyKeys.all, 'catalog'] as const,
  history: () => [...tidyKeys.all, 'history'] as const,
  deletion: (entryId: string) => [...tidyKeys.all, 'deletion', entryId] as const,
};

/** The houses of the user and those shared with them, in the order they were added. */
export const housesQueryOptions = queryOptions({
  queryKey: tidyKeys.houses(),
  queryFn: fetchHouses,
  // Without a shared house, nothing tells that somebody has just shared a first one.
  refetchOnWindowFocus: 'always',
});

/** The rooms of every house with their tasks, in the order they were added. */
export const roomsQueryOptions = queryOptions({
  queryKey: tidyKeys.rooms(),
  queryFn: fetchRooms,
  refetchOnWindowFocus: 'always',
});

/** The kinds of rooms and the tasks to choose from. */
export const catalogQueryOptions = queryOptions({
  queryKey: tidyKeys.catalog(),
  queryFn: fetchCatalog,
});

/** What was done in the houses of the user, latest first, one page at a time. */
export const historyInfiniteQueryOptions = infiniteQueryOptions({
  queryKey: tidyKeys.history(),
  queryFn: ({ pageParam }) => fetchHistoryPage(pageParam),
  initialPageParam: undefined as string | undefined,
  getNextPageParam: (page) => page.nextCursor ?? undefined,
});

/** The houses of the user, loaded beforehand by their route. */
export function useHouses() {
  return useSuspenseQuery(housesQueryOptions).data;
}

/** Who can access a house, loaded once `enabled`; undefined meanwhile. */
export function useHouseSharing(houseId: string, enabled = true) {
  return useQuery({
    queryKey: tidyKeys.sharing(houseId),
    queryFn: () => fetchHouseSharing(houseId),
    enabled,
  }).data;
}

/** The rooms of every house, loaded beforehand by their route. */
export function useRooms() {
  return useSuspenseQuery(roomsQueryOptions).data;
}

/** The catalogue, loaded once `enabled`. */
export function useCatalogOnDemand(enabled: boolean) {
  return useQuery({ ...catalogQueryOptions, enabled });
}

/** The catalogue, loaded beforehand by its route. */
export function useCatalog() {
  return useSuspenseQuery(catalogQueryOptions).data;
}

/**
 * The history, loaded page after page (the route loader fetched the first one). Only the first
 * one is kept afterwards: any change loads again, one by one, all the pages there are.
 */
export function useHistory() {
  const queryClient = useQueryClient();
  useEffect(
    () => () => {
      queryClient.setQueryData<InfiniteData<HistoryPage, string | undefined>>(
        tidyKeys.history(),
        (history) =>
          history === undefined
            ? history
            : { pages: history.pages.slice(0, 1), pageParams: history.pageParams.slice(0, 1) },
        // It is as old as it was.
        { updatedAt: queryClient.getQueryState(tidyKeys.history())?.dataUpdatedAt ?? 0 },
      );
    },
    [queryClient],
  );
  return useSuspenseInfiniteQuery(historyInfiniteQueryOptions);
}

/** What deleting an entry of the history would do to its task, as it is now. */
export function useHistoryDeletion(entryId: string, enabled: boolean) {
  return useQuery({
    queryKey: tidyKeys.deletion(entryId),
    queryFn: () => fetchHistoryDeletion(entryId),
    enabled,
    gcTime: 0,
  });
}
