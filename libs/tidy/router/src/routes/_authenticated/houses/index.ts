import { housesQueryOptions, roomsQueryOptions } from '@javel/tidy-data';
import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/_authenticated/houses/')({
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(housesQueryOptions),
      context.queryClient.ensureQueryData(roomsQueryOptions),
    ]);
  },
});
