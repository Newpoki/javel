import { Skeleton } from '@javel/shared-ui/components/skeleton';

const CARDS = [1, 2];
const ROWS = [1, 2, 3, 4];
const FIELDS = [1, 2, 3, 4, 5, 6];

/** Placeholder of {@link AdminPage} while it loads. */
export function AdminPageSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true">
      <div className="flex flex-col gap-1">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-6 w-72 max-w-full" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {CARDS.map((card) => (
          <Skeleton key={card} className="h-20 w-full" />
        ))}
      </div>
    </div>
  );
}

/** Placeholder of the lists of the admin panel. */
export function AdminListSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-8 w-20" />
        <div className="flex items-center justify-between">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-8 w-24" />
        </div>
      </div>
      <div className="divide-y border-y">
        {ROWS.map((row) => (
          <div key={row} className="py-3">
            <Skeleton className="h-11 w-full" />
          </div>
        ))}
      </div>
    </div>
  );
}

/** Placeholder of the forms of the admin panel. */
export function AdminFormSkeleton() {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6" aria-busy="true">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-8 w-20" />
        <Skeleton className="h-8 w-56" />
      </div>
      <div className="grid gap-6 md:grid-cols-2">
        {FIELDS.map((field) => (
          <div key={field} className="flex flex-col gap-2">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-8 w-full" />
          </div>
        ))}
      </div>
    </div>
  );
}
