import { Skeleton } from '@javel/shared-ui/components/skeleton';

/** Placeholder of {@link HomePage} while it loads. */
export function HomePageSkeleton() {
  return (
    <div
      className="flex min-h-[calc(100dvh-7rem)] flex-col items-center justify-center gap-10 md:gap-14 xl:-mx-24 2xl:-mx-56"
      aria-busy="true"
    >
      <Skeleton className="h-64 w-full max-w-4xl md:h-60 xl:h-80 2xl:h-104 2xl:max-w-7xl" />
      <Skeleton className="h-7 w-160 max-w-full md:h-10" />
      <Skeleton className="h-12 w-56 md:h-14 md:w-64" />
    </div>
  );
}
