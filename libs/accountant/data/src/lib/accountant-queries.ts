import { isHttpError } from '@javel/shared-data';
import { queryOptions, useSuspenseQuery } from '@tanstack/react-query';

import { fetchAccount, fetchAccounts, fetchRecurrences, fetchTags } from './accountant-api.ts';

export const accountantKeys = {
  all: ['accountant'] as const,
  accounts: () => [...accountantKeys.all, 'accounts'] as const,
  tags: (accountId: string) => [...accountantKeys.all, 'tags', accountId] as const,
  account: (accountId: string) => [...accountantKeys.all, 'account', accountId] as const,
  recurrences: (accountId: string) => [...accountantKeys.all, 'recurrences', accountId] as const,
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
