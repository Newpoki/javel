import type { GroceryProduct } from '@javel/groceries-utils';
import { Skeleton } from '@javel/shared-ui/components/skeleton';
import { cn } from '@javel/shared-utils';
import { CircleCheckIcon, CircleIcon } from 'lucide-react';

export type ProductRowProps = {
  product: GroceryProduct;
  onToggle: () => void;
};

/** A product of the list: an empty circle until it is in the cart, then a check. */
export function ProductRow({ product, onToggle }: ProductRowProps) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={product.checked}
      className="flex w-full items-center gap-3 rounded-md px-2 py-3 text-left transition-colors hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
      onClick={onToggle}
    >
      {product.checked ? (
        <CircleCheckIcon className="size-5 shrink-0 text-primary" aria-hidden />
      ) : (
        <CircleIcon className="size-5 shrink-0 text-muted-foreground" aria-hidden />
      )}
      <span
        className={cn(
          'min-w-0 break-words',
          product.checked && 'text-muted-foreground line-through',
        )}
      >
        {product.label}
      </span>
    </button>
  );
}

/** Placeholder of {@link ProductRow}; `width` mimics labels of various lengths. */
export function ProductRowSkeleton({ width }: { width: string }) {
  return (
    <div className="flex items-center gap-3 px-2 py-3">
      <Skeleton className="size-5 shrink-0 rounded-full" />
      <Skeleton className={cn('h-4', width)} />
    </div>
  );
}
