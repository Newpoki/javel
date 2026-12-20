import { accountQueryOptions, isAccountNotFound } from '@javel/accountant-data';
import { createFileRoute, notFound } from '@tanstack/react-router';

export const Route = createFileRoute('/_authenticated/accounts/$accountId')({
  loader: async ({ context, params }) => {
    try {
      await context.queryClient.ensureQueryData(accountQueryOptions(params.accountId));
    } catch (error) {
      // Accounts of other users answer 404 too: they do not exist for this user.
      if (isAccountNotFound(error)) {
        throw notFound();
      }
      throw error;
    }
  },
});
