import { accountantEventSchema } from '@javel/accountant-utils';
import { useLiveEvents, type QueryKey } from '@javel/shared-data';
import { localDay } from '@javel/shared-utils/days';
import { useQuery } from '@tanstack/react-query';

import { accountantKeys, accountsQueryOptions } from './accountant-queries.ts';

/** What to load again when an account changed. */
function keysOf(event: unknown): readonly QueryKey[] {
  const parsed = accountantEventSchema.safeParse(event);
  if (!parsed.success) {
    return [];
  }
  const { accountId } = parsed.data;
  return [
    accountantKeys.accounts(),
    accountantKeys.account(accountId),
    accountantKeys.recurrences(accountId),
    accountantKeys.tags(accountId),
    accountantKeys.cards(accountId),
    accountantKeys.activity(accountId),
  ];
}

/**
 * Keeps the page up to date with what others do to the shared accounts, and with the payments that
 * the phone of the user adds, if there are any.
 */
export function useAccountantEvents(): void {
  const enabled =
    useQuery(accountsQueryOptions(localDay(new Date()))).data?.some(
      ({ shared, hasCards }) => shared || hasCards,
    ) ?? false;
  useLiveEvents({
    url: '/api/accountant/events',
    enabled,
    allKey: accountantKeys.all,
    keysOf,
  });
}
