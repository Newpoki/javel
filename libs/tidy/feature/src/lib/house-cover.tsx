import { useTranslation } from '@javel/shared-i18n';
import { Badge } from '@javel/shared-ui/components/badge';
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

/**
 * The top of the card of a house: its image, or an illustration, which grows under the pointer.
 * It tells when the house belongs to somebody else.
 */
export function HouseCover({ house }: { house: TidyHouse }) {
  const { t } = useTranslation('tidy');

  return (
    <div className={cn('relative overflow-hidden', COVER_CLASS)}>
      {house.imageId === null ? (
        <HouseIllustration className={cn('size-full', ZOOM_CLASS)} />
      ) : (
        <HouseImage house={house} className={ZOOM_CLASS} />
      )}
      {house.role === 'guest' && (
        <Badge variant="secondary" className="absolute top-3 right-3 shadow-sm">
          {t('houses.sharedWithYou')}
        </Badge>
      )}
    </div>
  );
}
