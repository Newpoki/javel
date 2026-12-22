import { Skeleton } from '@javel/shared-ui/components/skeleton';
import { cn } from '@javel/shared-utils';

import { GroceryListCardSkeleton } from './lib/grocery-list-card-skeleton.tsx';
import { PINNED_BAR_CLASS } from './lib/pinned-bar-class.ts';
import { ProductRowSkeleton } from './lib/product-row-skeleton.tsx';

const LIST_PLACEHOLDERS = ['first', 'second', 'third', 'fourth'] as const;

/** Widths of the placeholder product labels, so they read like a real list. */
const PRODUCT_PLACEHOLDER_WIDTHS = ['w-32', 'w-24', 'w-40', 'w-28', 'w-20'] as const;

/** Placeholder of the grocery lists page while it loads. */
export function GroceryListsPageSkeleton() {
  return (
    <div className="flex flex-col gap-6 pb-24" aria-busy="true">
      <Skeleton className="h-8 w-56" />
      <ul className="grid gap-3 sm:grid-cols-2">
        {LIST_PLACEHOLDERS.map((key) => (
          <li key={key}>
            <GroceryListCardSkeleton />
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Placeholder of the new grocery list page while it loads. */
export function NewGroceryListPageSkeleton() {
  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-6" aria-busy="true">
      <Skeleton className={cn('h-1.5', PINNED_BAR_CLASS)} />
      <Skeleton className="h-8 w-48" />
      <div className="flex flex-col gap-3">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-8 w-full" />
      </div>
      <Skeleton className="h-8 w-full" />
    </div>
  );
}

/** Placeholder of a grocery list while it loads. */
export function GroceryListPageSkeleton() {
  return (
    <div className="flex flex-col gap-6 pb-24" aria-busy="true">
      <div className="flex items-center gap-1">
        <Skeleton className="-ml-2 size-9 shrink-0 rounded-md" />
        <Skeleton className="h-8 w-48" />
        <Skeleton className="-mr-2 ml-auto size-9 shrink-0 rounded-md" />
      </div>
      <ul className="flex flex-col">
        {PRODUCT_PLACEHOLDER_WIDTHS.map((width) => (
          <li key={width}>
            <ProductRowSkeleton width={width} />
          </li>
        ))}
      </ul>
    </div>
  );
}
