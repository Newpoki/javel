import type { ActivityPage } from '@javel/accountant-utils';
import { isHttpError } from '@javel/shared-data';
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
  fetchAccount,
  fetchAccounts,
  fetchActivity,
  fetchCards,
  fetchRecurrences,
  fetchTags,
} from './accountant-api.ts';

export const accountantKeys = {
  all: ['accountant'] as const,
  accounts: () => [...accountantKeys.all, 'accounts'] as const,
  tags: (accountId: string) => [...accountantKeys.all, 'tags', accountId] as const,
  cards: (accountId: string) => [...accountantKeys.all, 'cards', accountId] as const,
  account: (accountId: string) => [...accountantKeys.all, 'account', accountId] as const,
  recurrences: (accountId: string) => [...accountantKeys.all, 'recurrences', accountId] as const,
  activity: (accountId: string) => [...accountantKeys.all, 'activity', accountId] as const,
};

/** Whether a request failed because the account does not exist or is not the user's. */
export function isAccountNotFound(error: unknown): boolean {
  return isHttpError(error, 404);
}

/** The accounts of the user, with what they hold on the day `today`. */
export function accountsQueryOptions(today: string) {
  return queryOptions({
    queryKey: [...accountantKeys.accounts(), today] as const,
    queryFn: () => fetchAccounts(today),
  });
}

/** An account with its transactions. */
export function accountQueryOptions(accountId: string) {
  return queryOptions({
    queryKey: accountantKeys.account(accountId),
    queryFn: () => fetchAccount(accountId),
    // A missing account stays missing: no point in asking again.
    retry: (failureCount, error) => !isAccountNotFound(error) && failureCount < 1,
  });
}

/** The recurrences of an account, transfers coming in included, by day. */
export function recurrencesQueryOptions(accountId: string) {
  return queryOptions({
    queryKey: accountantKeys.recurrences(accountId),
    queryFn: () => fetchRecurrences(accountId),
    retry: (failureCount, error) => !isAccountNotFound(error) && failureCount < 1,
  });
}

/** The tags of an account, by name. */
export function tagsQueryOptions(accountId: string) {
  return queryOptions({
    queryKey: accountantKeys.tags(accountId),
    queryFn: () => fetchTags(accountId),
    retry: (failureCount, error) => !isAccountNotFound(error) && failureCount < 1,
  });
}

/** The tags of an account, loaded beforehand by its route. */
export function useTags(accountId: string) {
  return useSuspenseQuery(tagsQueryOptions(accountId)).data;
}

/** The cards that the user added to an account. */
export function cardsQueryOptions(accountId: string) {
  return queryOptions({
    queryKey: accountantKeys.cards(accountId),
    queryFn: () => fetchCards(accountId),
    retry: (failureCount, error) => !isAccountNotFound(error) && failureCount < 1,
  });
}

/** The cards that the user added to an account, loaded beforehand by its route. */
export function useCards(accountId: string) {
  return useSuspenseQuery(cardsQueryOptions(accountId)).data;
}

/** The accounts of the user, loaded beforehand by their route. */
export function useAccounts(today: string) {
  return useSuspenseQuery(accountsQueryOptions(today)).data;
}

/** The recurrences of an account, loaded beforehand by their route. */
export function useRecurrences(accountId: string) {
  return useSuspenseQuery(recurrencesQueryOptions(accountId)).data;
}

/** An account, loaded beforehand by its route. */
export function useAccount(accountId: string) {
  return useSuspenseQuery(accountQueryOptions(accountId)).data;
}

/**
 * Whether an account on screen turned out to be gone when loaded again: deleted, or no longer
 * shared with the user. What was loaded before stays meanwhile.
 */
export function useIsAccountLost(accountId: string): boolean {
  return isAccountNotFound(useQuery(accountQueryOptions(accountId)).error);
}

/** What the members did to an account, latest first, one page at a time. */
export function activityInfiniteQueryOptions(accountId: string) {
  return infiniteQueryOptions({
    queryKey: accountantKeys.activity(accountId),
    queryFn: ({ pageParam }) => fetchActivity(accountId, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    retry: (failureCount, error) => !isAccountNotFound(error) && failureCount < 1,
  });
}

/**
 * The history of an account, loaded page after page (the route loader fetched the first one).
 * Only the first one is kept afterwards: any change loads again, one by one, all the pages there
 * are.
 */
export function useActivity(accountId: string) {
  const queryClient = useQueryClient();
  useEffect(
    () => () => {
      const queryKey = accountantKeys.activity(accountId);
      queryClient.setQueryData<InfiniteData<ActivityPage, string | undefined>>(
        queryKey,
        (activity) =>
          activity === undefined
            ? activity
            : { pages: activity.pages.slice(0, 1), pageParams: activity.pageParams.slice(0, 1) },
        // It is as old as it was.
        { updatedAt: queryClient.getQueryState(queryKey)?.dataUpdatedAt ?? 0 },
      );
    },
    [queryClient, accountId],
  );
  return useSuspenseInfiniteQuery(activityInfiniteQueryOptions(accountId));
}
