import { useTranslation } from '@javel/shared-i18n';
import { Button } from '@javel/shared-ui/components/button';
import { cn } from '@javel/shared-utils';
import { Link } from '@javel/tidy-router';
import { houseImagePath, type TidyHouse } from '@javel/tidy-utils';
import { ArrowLeftIcon } from 'lucide-react';

import { HouseMenu } from './house-menu.tsx';

/** Buttons laid on the image, in both themes. */
const ON_IMAGE_CLASS =
  'text-white hover:bg-white/20 hover:text-white dark:hover:bg-white/20 focus-visible:ring-white/70';

/** The name of a house between the way back and its options, over its image if it has one. */
export function HouseHeader({ house }: { house: TidyHouse }) {
  const { t } = useTranslation('tidy');
  const { imageId } = house;
  const hasImage = imageId !== null;

  return (
    <header
      className={cn(
        'flex items-start gap-1',
        hasImage &&
          'relative isolate min-h-44 items-end overflow-hidden rounded-xl bg-neutral-800 px-4 py-3 text-white sm:min-h-56',
      )}
    >
      {hasImage && (
        <>
          <img
            src={houseImagePath(house.id, imageId)}
            alt=""
            className="absolute inset-0 -z-10 size-full object-cover"
          />
          {/* Keeps the name readable, whatever the image. */}
          <div
            className="absolute inset-0 -z-10 bg-linear-to-t from-black/80 via-black/45 to-black/10"
            aria-hidden
          />
        </>
      )}
      <Button
        variant="ghost"
        size="icon-lg"
        className={cn('-ml-2 shrink-0', hasImage && ON_IMAGE_CLASS)}
        asChild
      >
        <Link to="/houses" aria-label={t('house.back')}>
          <ArrowLeftIcon aria-hidden />
        </Link>
      </Button>
      <h1 className="min-w-0 flex-1 text-2xl font-semibold break-words">{house.name}</h1>
      <HouseMenu house={house} {...(hasImage && { className: ON_IMAGE_CLASS })} />
    </header>
  );
}
