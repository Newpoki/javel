import { Skeleton } from '@javel/shared-ui/components/skeleton';

const ROWS = [1, 2, 3];

/** Placeholder of {@link ReferencesPage} while it loads. */
export function ReferencesPageSkeleton() {
  return (
    <div className="flex flex-col gap-10" aria-busy="true">
      <div className="flex flex-col gap-3">
        <Skeleton className="h-9 w-56 md:h-12 md:w-72" />
        <Skeleton className="h-7 w-112 max-w-full" />
      </div>
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-12 w-full" />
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
