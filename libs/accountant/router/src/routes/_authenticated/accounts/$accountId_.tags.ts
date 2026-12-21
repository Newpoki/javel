import { accountQueryOptions, isAccountNotFound, tagsQueryOptions } from '@javel/accountant-data';
import { createFileRoute, notFound } from '@tanstack/react-router';

/** The tags of an account, outside of its page. */
export const Route = createFileRoute('/_authenticated/accounts/$accountId_/tags')({
  loader: async ({ context, params }) => {
    try {
      await Promise.all([
        context.queryClient.ensureQueryData(accountQueryOptions(params.accountId)),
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
