import { groceryListQueryOptions, isGroceryListNotFound } from '@javel/groceries-data';
import { createFileRoute, notFound } from '@tanstack/react-router';

export const Route = createFileRoute('/_authenticated/groceries/$groceryListId')({
  loader: async ({ context, params }) => {
    try {
      await context.queryClient.ensureQueryData(groceryListQueryOptions(params.groceryListId));
    } catch (error) {
      // Lists of other users answer 404 too: they do not exist for this user.
      if (isGroceryListNotFound(error)) {
        throw notFound();
      }
      throw error;
    }
  },
});
