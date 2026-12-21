import {
  accountQueryOptions,
  activityInfiniteQueryOptions,
  isAccountNotFound,
} from '@javel/accountant-data';
import { createFileRoute, notFound } from '@tanstack/react-router';

/** What the members did to an account, outside of its page. */
export const Route = createFileRoute('/_authenticated/accounts/$accountId_/history')({
  loader: async ({ context, params }) => {
    try {
      await Promise.all([
        context.queryClient.ensureQueryData(accountQueryOptions(params.accountId)),
        context.queryClient.ensureInfiniteQueryData(activityInfiniteQueryOptions(params.accountId)),
      ]);
    } catch (error) {
      if (isAccountNotFound(error)) {
        throw notFound();
      }
      throw error;
    }
  },
});
