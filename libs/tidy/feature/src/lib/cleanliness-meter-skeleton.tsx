import { Skeleton } from '@javel/shared-ui/components/skeleton';
import { cn } from '@javel/shared-utils';

/** The same width everywhere, so that the bars of a list line up. */
export const METER_WIDTH_CLASS = 'w-32 shrink-0 sm:w-40';

/** Placeholder of {@link CleanlinessMeter}. */
export function CleanlinessMeterSkeleton() {
  return (
    <div className={cn('flex flex-col items-center gap-1.5', METER_WIDTH_CLASS)}>
      <Skeleton className="h-2 w-full rounded-full" />
      <Skeleton className="h-4 w-20" />
    </div>
  );
}
