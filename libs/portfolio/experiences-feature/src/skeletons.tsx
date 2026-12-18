import { Skeleton } from '@javel/shared-ui/components/skeleton';

const ENTRIES = [1, 2, 3];

/** Placeholder of {@link ExperiencesPage} while it loads. */
export function ExperiencesPageSkeleton() {
  return (
    <div className="flex flex-col gap-10" aria-busy="true">
      <div className="flex flex-col gap-3">
        <Skeleton className="h-9 w-56 md:h-12 md:w-80" />
        <Skeleton className="h-7 w-112 max-w-full" />
      </div>
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-12 border-l pl-6 md:pl-10">
        {ENTRIES.map((entry) => (
          <div key={entry} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1">
              <Skeleton className="h-7 w-48" />
              <Skeleton className="h-5 w-64" />
              <Skeleton className="h-5 w-32" />
            </div>
            <Skeleton className="h-28 w-full" />
          </div>
        ))}
      </div>
    </div>
  );
}
