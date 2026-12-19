import { cn } from '@javel/shared-utils';
import { houseImagePath, type TidyHouse } from '@javel/tidy-utils';

import { HouseIllustration } from './house-illustration.tsx';

/** Width over height of the images of houses, wherever they show. */
export const COVER_ASPECT_RATIO = 5 / 2;
/** Gives an element the shape of {@link COVER_ASPECT_RATIO}. */
export const COVER_CLASS = 'aspect-[5/2]';

/** The part of its image the owner of a house chose, filling its container. */
export function HouseImage({ house, className }: { house: TidyHouse; className?: string }) {
  const { x, y } = house.imagePosition;
  return house.imageId === null ? null : (
    <img
      src={houseImagePath(house.id, house.imageId)}
      alt=""
      loading="lazy"
      className={cn('size-full object-cover', className)}
      style={{ objectPosition: `${x}% ${y}%` }}
    />
  );
}

const ZOOM_CLASS =
  'transition-transform duration-300 ease-out group-hover/card:scale-105 motion-reduce:transition-none motion-reduce:group-hover/card:scale-100';

/** The top of the card of a house: its image, or an illustration. It grows under the pointer. */
export function HouseCover({ house }: { house: TidyHouse }) {
  return (
    <div className={cn('overflow-hidden', COVER_CLASS)}>
      {house.imageId === null ? (
        <HouseIllustration className={cn('size-full', ZOOM_CLASS)} />
      ) : (
        <HouseImage house={house} className={ZOOM_CLASS} />
      )}
    </div>
  );
}
