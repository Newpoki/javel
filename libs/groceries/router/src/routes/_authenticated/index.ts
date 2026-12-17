import { groceryListsInfiniteQueryOptions } from '@javel/groceries-data';
import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/_authenticated/')({
  loader: async ({ context }) => {
    await context.queryClient.ensureInfiniteQueryData(groceryListsInfiniteQueryOptions);
  },
});
