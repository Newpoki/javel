import { Link } from '@javel/tidy-router';
import type { TidyRoom } from '@javel/tidy-utils';

import { PLACE_LINK_CLASS, PlaceCard } from './place-card.tsx';
import { useLocalizedName } from './use-localized-name.ts';

/** A room in its house, leading to its tasks. */
export function RoomCard({ room, now }: { room: TidyRoom; now: Date }) {
  const name = useLocalizedName()(room.name);

  return (
    <PlaceCard name={name} tasks={room.tasks} now={now}>
      <Link
        to="/houses/$houseId/rooms/$roomId"
        params={{ houseId: room.houseId, roomId: room.id }}
        className={PLACE_LINK_CLASS}
      >
        {name}
      </Link>
    </PlaceCard>
  );
}
