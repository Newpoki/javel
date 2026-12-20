import {
  accountQueryOptions,
  accountsQueryOptions,
  isAccountNotFound,
  recurrencesQueryOptions,
  tagsQueryOptions,
} from '@javel/accountant-data';
import { localDay } from '@javel/shared-utils/days';
import { createFileRoute, notFound } from '@tanstack/react-router';

/** The recurrences of an account, outside of its page. */
export const Route = createFileRoute('/_authenticated/accounts/$accountId_/recurrences')({
  loader: async ({ context, params }) => {
    try {
      await Promise.all([
        context.queryClient.ensureQueryData(accountQueryOptions(params.accountId)),
        context.queryClient.ensureQueryData(recurrencesQueryOptions(params.accountId)),
        // Where money can be transferred.
        context.queryClient.ensureQueryData(accountsQueryOptions(localDay(new Date()))),
        context.queryClient.ensureQueryData(tagsQueryOptions(params.accountId)),
      ]);
    } catch (error) {
      if (isAccountNotFound(error)) {
        throw notFound();
      }
      throw error;
    }
  },
});
