import { useTranslation } from '@javel/shared-i18n';
import { Card, CardDescription, CardTitle } from '@javel/shared-ui/components/card';
import { Skeleton } from '@javel/shared-ui/components/skeleton';
import { roomCleanliness, type TidyTask } from '@javel/tidy-utils';
import type { ReactNode } from 'react';

import { CleanlinessMeter, CleanlinessMeterSkeleton } from './cleanliness-meter.tsx';

/** For the link of a {@link PlaceCard} to cover it all. */
export const PLACE_LINK_CLASS = 'outline-none after:absolute after:inset-0';

export type PlaceCardProps = {
  name: string;
  /** Everything to do there. */
  tasks: readonly TidyTask[];
  now: Date;
  /** Address of the image at the top of the card. */
  imageUrl?: string | undefined;
  /** The name, leading to the place, with {@link PLACE_LINK_CLASS}. */
  children: ReactNode;
};

/** A house or a room in a list: how many tasks it has, and how clean it is. */
export function PlaceCard({ name, tasks, now, imageUrl, children }: PlaceCardProps) {
  const { t } = useTranslation('tidy');
  const cleanliness = roomCleanliness(tasks, now);

  return (
    <Card className="relative gap-0 py-0 transition-colors hover:bg-muted/50 has-[a:focus-visible]:ring-3 has-[a:focus-visible]:ring-ring/50">
      {imageUrl !== undefined && (
        <img src={imageUrl} alt="" loading="lazy" className="h-32 w-full object-cover" />
      )}
      <div className="flex min-h-18 items-center gap-4 px-4 py-3">
        <div className="min-w-0 flex-1">
          <CardTitle>
            <h2 className="truncate">{children}</h2>
          </CardTitle>
          <CardDescription className="text-xs">
            {tasks.length === 0
              ? t('rooms.noTasks')
              : t('rooms.taskCount', { count: tasks.length })}
          </CardDescription>
        </div>
        {cleanliness !== null && (
          <CleanlinessMeter cleanliness={cleanliness} label={t('cleanliness.room', { name })} />
        )}
      </div>
    </Card>
  );
}

/** Placeholder of {@link PlaceCard}. */
export function PlaceCardSkeleton() {
  return (
    <Card className="min-h-18 flex-row items-center px-4 py-3">
      <div className="flex flex-1 flex-col gap-1.5">
        <Skeleton className="h-5 w-28" />
        <Skeleton className="h-4 w-16" />
      </div>
      <CleanlinessMeterSkeleton />
    </Card>
  );
}
