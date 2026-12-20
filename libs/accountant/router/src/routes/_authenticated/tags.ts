import { tagsQueryOptions } from '@javel/accountant-data';
import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/_authenticated/tags')({
  loader: async ({ context }) => {
    await context.queryClient.ensureQueryData(tagsQueryOptions);
  },
});
