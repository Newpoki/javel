import { Skeleton } from '@javel/shared-ui/components/skeleton';

const ROWS = ['first', 'second', 'third', 'fourth', 'fifth'] as const;

/** Placeholder of the lists of the admin panel while the catalogue loads. */
export function AdminListSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true">
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <Skeleton className="h-8 w-36" />
          <Skeleton className="h-6 w-80 max-w-full" />
        </div>
        <div className="flex items-center justify-between">
          <Skeleton className="h-10 w-40" />
          <Skeleton className="h-8 w-32" />
        </div>
      </div>
      <div className="divide-y border-y">
        {ROWS.map((row) => (
          <div key={row} className="px-2 py-3">
            <Skeleton className="h-11 w-full" />
          </div>
        ))}
      </div>
    </div>
  );
}
