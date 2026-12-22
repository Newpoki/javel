import { Skeleton } from '@javel/shared-ui/components/skeleton';

/** Placeholder of a day of the history. */
export function HistoryDaySkeleton() {
  return (
    <div className="flex flex-col gap-3">
      <Skeleton className="h-6 w-44" />
      <Skeleton className="h-32 w-full rounded-xl" />
    </div>
  );
}
