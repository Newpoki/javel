import {
  infiniteQueryOptions,
  queryOptions,
  useQuery,
  useSuspenseInfiniteQuery,
  useSuspenseQuery,
} from '@tanstack/react-query';

import { fetchCatalog, fetchHistoryPage, fetchHouses, fetchRooms } from './tidy-api.ts';

export const tidyKeys = {
  all: ['tidy'] as const,
  houses: () => [...tidyKeys.all, 'houses'] as const,
  rooms: () => [...tidyKeys.all, 'rooms'] as const,
  catalog: () => [...tidyKeys.all, 'catalog'] as const,
  history: () => [...tidyKeys.all, 'history'] as const,
};

/** The houses of the user, in the order they were added. */
export const housesQueryOptions = queryOptions({
  queryKey: tidyKeys.houses(),
  queryFn: fetchHouses,
});

/** The rooms of every house of the user with their tasks, in the order they were added. */
export const roomsQueryOptions = queryOptions({
  queryKey: tidyKeys.rooms(),
  queryFn: fetchRooms,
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

/** The history, loaded page after page (the route loader fetched the first one). */
export function useHistory() {
  return useSuspenseInfiniteQuery(historyInfiniteQueryOptions);
}
