import { Link } from '@javel/tidy-router';
import type { TidyHouse, TidyTask } from '@javel/tidy-utils';

import { HouseCover } from './house-cover.tsx';
import { PLACE_LINK_CLASS, PlaceCard } from './place-card.tsx';

export type HouseCardProps = {
  house: TidyHouse;
  /** The tasks of all its rooms. */
  tasks: readonly TidyTask[];
  now: Date;
  /** Whether the houses are being reordered. */
  reordering: boolean;
};

/** A house in the list, leading to its rooms. */
export function HouseCard({ house, tasks, now, reordering }: HouseCardProps) {
  return (
    <PlaceCard
      name={house.name}
      tasks={tasks}
      now={now}
      cover={<HouseCover house={house} />}
      reordering={reordering}
    >
      <Link
        to="/houses/$houseId"
        params={{ houseId: house.id }}
        tabIndex={reordering ? -1 : undefined}
        className={PLACE_LINK_CLASS}
      >
        {house.name}
      </Link>
    </PlaceCard>
  );
}
