import { groceryListsInfiniteQueryOptions } from '@javel/groceries-data';
import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/_authenticated/groceries/')({
  loader: async ({ context }) => {
    await context.queryClient.ensureInfiniteQueryData(groceryListsInfiniteQueryOptions);
  },
});
