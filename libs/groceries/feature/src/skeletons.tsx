import { Skeleton } from '@javel/shared-ui/components/skeleton';

/** Placeholder of the grocery lists page while it loads. */
export function GroceryListsPageSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true">
      <Skeleton className="h-8 w-56" />
    </div>
  );
}

/** Placeholder of the new grocery list page while it loads. */
export function NewGroceryListPageSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true">
      <Skeleton className="h-8 w-48" />
    </div>
  );
}

/** Placeholder of a grocery list while it loads. */
export function GroceryListPageSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true">
      <Skeleton className="h-8 w-48" />
    </div>
  );
}
