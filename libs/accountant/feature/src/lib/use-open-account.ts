import { useAccount, useIsAccountLost } from '@javel/accountant-data';
import { notFound } from '@javel/accountant-router';

/**
 * The account a page is about, loaded beforehand by its route; the page turns into its "not
 * found" one if the account goes while open, deleted or no longer shared with the user.
 */
export function useOpenAccount(accountId: string) {
  const account = useAccount(accountId);
  if (useIsAccountLost(accountId)) {
    throw notFound();
  }
  return account;
}
