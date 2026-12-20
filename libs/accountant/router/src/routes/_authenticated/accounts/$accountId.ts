import {
  accountQueryOptions,
  accountsQueryOptions,
  isAccountNotFound,
  tagsQueryOptions,
} from '@javel/accountant-data';
import { localDay } from '@javel/shared-utils/days';
import { createFileRoute, notFound } from '@tanstack/react-router';

export const Route = createFileRoute('/_authenticated/accounts/$accountId')({
  loader: async ({ context, params }) => {
    try {
      await Promise.all([
        context.queryClient.ensureQueryData(accountQueryOptions(params.accountId)),
        // Where money can be transferred.
        context.queryClient.ensureQueryData(accountsQueryOptions(localDay(new Date()))),
        context.queryClient.ensureQueryData(tagsQueryOptions),
      ]);
    } catch (error) {
      // Accounts of other users answer 404 too: they do not exist for this user.
      if (isAccountNotFound(error)) {
        throw notFound();
      }
      throw error;
    }
  },
});
