import { useTranslation } from '@javel/shared-i18n';
import { Button } from '@javel/shared-ui/components/button';
import { cn } from '@javel/shared-utils';
import { Link } from '@javel/tidy-router';
import type { TidyHouse } from '@javel/tidy-utils';
import { ArrowLeftIcon } from 'lucide-react';

import { COVER_CLASS } from './cover-shape.ts';
import { HouseImage } from './house-cover.tsx';
import { HouseMenu } from './house-menu.tsx';
import { ShareHouseButton } from './share-house-button.tsx';

/** Buttons laid on the image, in both themes. */
const ON_IMAGE_CLASS =
  'text-white hover:bg-white/20 hover:text-white dark:hover:bg-white/20 focus-visible:ring-white/70';

/** The name of a house between the way back and its sharing and options, over its image if it has one. */
export function HouseHeader({ house }: { house: TidyHouse }) {
  const { t } = useTranslation('tidy');
  const hasImage = house.imageId !== null;
  const onImage = hasImage ? { className: ON_IMAGE_CLASS } : {};

  return (
    <header
      className={cn(
        'flex items-start gap-1',
        hasImage && [
          'relative isolate items-end overflow-hidden rounded-xl bg-neutral-800 px-4 py-3 text-white',
          COVER_CLASS,
        ],
      )}
    >
      {hasImage && (
        <>
          <HouseImage house={house} className="absolute inset-0 -z-10" />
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
      <h1
        className={cn(
          'min-w-0 flex-1 text-2xl font-semibold break-words',
          // The image keeps its shape, however long the name.
          hasImage && 'line-clamp-3',
        )}
      >
        {house.name}
      </h1>
      {house.role === 'owner' && <ShareHouseButton house={house} {...onImage} />}
      <HouseMenu house={house} {...onImage} />
    </header>
  );
}
