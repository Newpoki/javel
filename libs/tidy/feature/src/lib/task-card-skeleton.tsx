import { Card } from '@javel/shared-ui/components/card';
import { Skeleton } from '@javel/shared-ui/components/skeleton';

import { CleanlinessMeterSkeleton } from './cleanliness-meter-skeleton.tsx';

/** Height shared by a task and its actions, which take its place. */
export const TASK_HEIGHT_CLASS = 'min-h-28';

/** Placeholder of {@link TaskCard}. */
export function TaskCardSkeleton() {
  return (
    <Card className={`${TASK_HEIGHT_CLASS} justify-center gap-1 px-4 py-3`}>
      <div className="flex items-start justify-between gap-3">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-5 w-24 rounded-full" />
      </div>
      <div className="flex items-center gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <Skeleton className="h-4 w-36 max-w-full" />
          <Skeleton className="h-4 w-20" />
        </div>
        <CleanlinessMeterSkeleton />
      </div>
    </Card>
  );
}
