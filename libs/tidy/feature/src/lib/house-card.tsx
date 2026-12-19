import { Link } from '@javel/tidy-router';
import type { TidyHouse, TidyTask } from '@javel/tidy-utils';

import { HouseCover } from './house-cover.tsx';
import { PLACE_LINK_CLASS, PlaceCard } from './place-card.tsx';

export type HouseCardProps = {
  house: TidyHouse;
  /** The tasks of all its rooms. */
  tasks: readonly TidyTask[];
  now: Date;
};

/** A house in the list, leading to its rooms. */
export function HouseCard({ house, tasks, now }: HouseCardProps) {
  return (
    <PlaceCard name={house.name} tasks={tasks} now={now} cover={<HouseCover house={house} />}>
      <Link to="/houses/$houseId" params={{ houseId: house.id }} className={PLACE_LINK_CLASS}>
        {house.name}
      </Link>
    </PlaceCard>
  );
}
