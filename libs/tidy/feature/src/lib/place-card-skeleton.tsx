import { Card } from '@javel/shared-ui/components/card';
import { Skeleton } from '@javel/shared-ui/components/skeleton';
import type { ReactNode } from 'react';

import { CleanlinessMeterSkeleton } from './cleanliness-meter-skeleton.tsx';

/** Placeholder of {@link PlaceCard}. */
export function PlaceCardSkeleton({ cover }: { cover?: ReactNode }) {
  return (
    <Card className="gap-0 py-0">
      {cover}
      <div className="flex min-h-18 items-center gap-4 px-4 py-3">
        <div className="flex flex-1 flex-col gap-1.5">
          <Skeleton className="h-5 w-28" />
          <Skeleton className="h-4 w-16" />
        </div>
        <CleanlinessMeterSkeleton />
      </div>
    </Card>
  );
}
