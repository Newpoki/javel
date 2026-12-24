import { accountQueryOptions, cardsQueryOptions, isAccountNotFound } from '@javel/accountant-data';
import { createFileRoute, notFound } from '@tanstack/react-router';

/** The payment cards of an account, outside of its page. */
export const Route = createFileRoute('/_authenticated/accounts/$accountId_/cards')({
  loader: async ({ context, params }) => {
    try {
      await Promise.all([
        context.queryClient.ensureQueryData(accountQueryOptions(params.accountId)),
        context.queryClient.ensureQueryData(cardsQueryOptions(params.accountId)),
      ]);
    } catch (error) {
      if (isAccountNotFound(error)) {
        throw notFound();
      }
      throw error;
    }
  },
});
