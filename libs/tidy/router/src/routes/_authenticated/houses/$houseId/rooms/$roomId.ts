import { housesQueryOptions, roomsQueryOptions } from '@javel/tidy-data';
import { createFileRoute, notFound } from '@tanstack/react-router';

/** A room and its tasks; the route below opens the actions of one of them, on the same page. */
export const Route = createFileRoute('/_authenticated/houses/$houseId/rooms/$roomId')({
  loader: async ({ context, params }) => {
    const [rooms] = await Promise.all([
      context.queryClient.ensureQueryData(roomsQueryOptions),
      // They tell what the user can do there.
      context.queryClient.ensureQueryData(housesQueryOptions),
    ]);
    if (!rooms.some(({ id, houseId }) => id === params.roomId && houseId === params.houseId)) {
      throw notFound();
    }
  },
});
