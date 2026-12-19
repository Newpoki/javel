import { Skeleton } from '@javel/shared-ui/components/skeleton';
import { Timeline, TimelineItem } from '@javel/shared-ui/components/timeline';

import { HistoryDaySkeleton } from './lib/history-page.tsx';
import { RoomCardSkeleton } from './lib/room-card.tsx';
import { TaskCardSkeleton } from './lib/task-card.tsx';

const ITEMS = ['first', 'second', 'third', 'fourth'] as const;

/** Placeholder of {@link RoomsPage} while it loads. */
export function RoomsPageSkeleton() {
  return (
    <div className="flex flex-col gap-6 pb-24" aria-busy="true">
      <Skeleton className="h-8 w-28" />
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {ITEMS.map((item) => (
          <RoomCardSkeleton key={item} />
        ))}
      </div>
    </div>
  );
}

/** Placeholder of {@link RoomPage} while it loads. */
export function RoomPageSkeleton() {
  return (
    <div className="flex flex-col gap-6 pb-24" aria-busy="true">
      <div className="flex h-9 items-center gap-3">
        <Skeleton className="size-5" />
        <Skeleton className="h-8 w-40" />
      </div>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {ITEMS.map((item) => (
          <TaskCardSkeleton key={item} />
        ))}
      </div>
    </div>
  );
}

/** Nothing: the page of the room is already there when the actions of a task open. */
export function TaskRouteSkeleton() {
  return null;
}

/** Placeholder of {@link HistoryPage} while it loads. */
export function HistoryPageSkeleton() {
  return (
    <div className="flex flex-col gap-8" aria-busy="true">
      <div className="flex flex-col gap-1">
        <Skeleton className="h-8 w-36" />
        <Skeleton className="h-6 w-52" />
      </div>
      <Timeline>
        {ITEMS.slice(0, 3).map((item) => (
          <TimelineItem key={item} dotClassName="top-1.5">
            <HistoryDaySkeleton />
          </TimelineItem>
        ))}
      </Timeline>
    </div>
  );
}
