import { Skeleton } from '@javel/shared-ui/components/skeleton';

const CARDS = [1, 2, 3, 4, 5, 6];
const ROWS = [1, 2, 3, 4, 5];

/** Placeholder of {@link ProjectsPage} while it loads. */
export function ProjectsPageSkeleton() {
  return (
    <div className="flex flex-col gap-10" aria-busy="true">
      <div className="flex flex-col gap-3">
        <Skeleton className="h-9 w-48 md:h-12 md:w-64" />
        <Skeleton className="h-7 w-112 max-w-full" />
      </div>
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {CARDS.map((card) => (
          <Skeleton key={card} className="h-64 w-full" />
        ))}
      </div>
    </div>
  );
}

/** Placeholder of {@link ProjectPage} while it loads. */
export function ProjectPageSkeleton() {
  return (
    <div className="flex flex-col gap-10" aria-busy="true">
      <div className="flex flex-col gap-3">
        <Skeleton className="h-8 w-36" />
        <div className="flex items-baseline justify-between gap-6">
          <Skeleton className="h-9 w-56 md:h-12 md:w-80" />
          <Skeleton className="h-7 w-16 md:h-9 md:w-24" />
        </div>
        <Skeleton className="h-7 w-112 max-w-full" />
      </div>
      <Skeleton className="aspect-video w-full" />
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-8">
        <Skeleton className="h-32 w-full" />
        <div className="divide-y border-y">
          {ROWS.map((row) => (
            <div key={row} className="flex justify-between py-4">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-5 w-32" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
