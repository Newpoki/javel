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
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-8 border-l-2 pl-6 md:pl-10">
        {ENTRIES.map((entry) => (
          <Skeleton key={entry} className="h-60 w-full rounded-xl" />
        ))}
      </div>
    </div>
  );
}
