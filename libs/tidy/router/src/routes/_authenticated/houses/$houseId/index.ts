import { housesQueryOptions, roomsQueryOptions } from '@javel/tidy-data';
import { createFileRoute, notFound } from '@tanstack/react-router';

/** A house and its rooms. */
export const Route = createFileRoute('/_authenticated/houses/$houseId/')({
  loader: async ({ context, params }) => {
    const [houses] = await Promise.all([
      context.queryClient.ensureQueryData(housesQueryOptions),
      context.queryClient.ensureQueryData(roomsQueryOptions),
    ]);
    if (!houses.some(({ id }) => id === params.houseId)) {
      throw notFound();
    }
  },
});
