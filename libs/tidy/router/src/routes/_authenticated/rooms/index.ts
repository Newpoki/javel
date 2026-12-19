import { roomsQueryOptions } from '@javel/tidy-data';
import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/_authenticated/rooms/')({
  loader: async ({ context }) => {
    await context.queryClient.ensureQueryData(roomsQueryOptions);
  },
});
