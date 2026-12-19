import { useLiveEvents, type QueryKey } from '@javel/shared-data';
import { tidyEventSchema } from '@javel/tidy-utils';
import { useQuery } from '@tanstack/react-query';

import { housesQueryOptions, tidyKeys } from './tidy-queries.ts';

/** What to load again when a house changed: each is loaded for every house at once. */
function keysOf(event: unknown): readonly QueryKey[] {
  return tidyEventSchema.safeParse(event).success
    ? [tidyKeys.houses(), tidyKeys.rooms(), tidyKeys.history()]
    : [];
}

/** Keeps the page up to date with what others do in the shared houses, if there are any. */
export function useTidyEvents(): void {
  const enabled = useQuery(housesQueryOptions).data?.some(({ shared }) => shared) ?? false;
  useLiveEvents({ url: '/api/tidy/events', enabled, allKey: tidyKeys.all, keysOf });
}
