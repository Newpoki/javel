import { accountsQueryOptions } from '@javel/accountant-data';
import { localDay } from '@javel/shared-utils/days';
import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/_authenticated/accounts/')({
  loader: async ({ context }) => {
    await context.queryClient.ensureQueryData(accountsQueryOptions(localDay(new Date())));
  },
});
