import type { GroceryProduct } from '@javel/groceries-utils';
import { useTranslation } from '@javel/shared-i18n';
import { Button } from '@javel/shared-ui/components/button';
import { Skeleton } from '@javel/shared-ui/components/skeleton';
import { cn } from '@javel/shared-utils';
import { CircleCheckIcon, CircleIcon, Trash2Icon } from 'lucide-react';

export type ProductRowProps = {
  product: GroceryProduct;
  onToggle: () => void;
  onDelete: () => void;
};

/**
 * A product of the list: an empty circle until it is in the cart, then a check; the
 * bin at the end deletes it from the list for good.
 */
export function ProductRow({ product, onToggle, onDelete }: ProductRowProps) {
  return (
    <div className="flex items-center gap-1">
      <button
        type="button"
        role="checkbox"
        aria-checked={product.checked}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-md px-2 py-3 text-left transition-colors hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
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
      <DeleteProductButton label={product.label} onClick={onDelete} />
    </div>
  );
}

/** Red bin deleting a product for good, at the end of its row. */
export function DeleteProductButton({ label, onClick }: { label: string; onClick: () => void }) {
  const { t } = useTranslation('groceries');

  return (
    <Button
      variant="ghost"
      size="icon"
      className="shrink-0 text-destructive hover:bg-destructive/10 hover:text-destructive dark:hover:bg-destructive/20"
      aria-label={t('product.delete', { label })}
      onClick={onClick}
    >
      <Trash2Icon aria-hidden />
    </Button>
  );
}

/** Placeholder of {@link ProductRow}; `width` mimics labels of various lengths. */
export function ProductRowSkeleton({ width }: { width: string }) {
  return (
    <div className="flex items-center gap-1">
      <div className="flex flex-1 items-center gap-3 px-2 py-3">
        <Skeleton className="size-5 shrink-0 rounded-full" />
        <Skeleton className={cn('h-4', width)} />
      </div>
      <Skeleton className="size-8 shrink-0 rounded-lg" />
    </div>
  );
}
