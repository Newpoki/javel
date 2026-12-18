import { Skeleton } from '@javel/shared-ui/components/skeleton';

/** Placeholder of {@link HomePage} while it loads. */
export function HomePageSkeleton() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-8" aria-busy="true">
      <div className="flex w-full flex-col items-center gap-3">
        <Skeleton className="h-10 w-64 md:h-15 md:w-96" />
        <Skeleton className="h-7 w-80 max-w-full md:h-8" />
      </div>
      <Skeleton className="h-6 w-96 max-w-full" />
      <Skeleton className="h-9 w-44" />
    </div>
  );
}
