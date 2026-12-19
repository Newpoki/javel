import { historyInfiniteQueryOptions } from '@javel/tidy-data';
import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/_authenticated/history')({
  loader: async ({ context }) => {
    await context.queryClient.ensureInfiniteQueryData(historyInfiniteQueryOptions);
  },
});
