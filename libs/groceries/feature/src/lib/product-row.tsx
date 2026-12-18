import { Skeleton } from '@javel/shared-ui/components/skeleton';
import { cn } from '@javel/shared-utils';
import { CircleCheckIcon, CircleIcon } from 'lucide-react';

export type ProductRowProps = {
  label: string;
  checked: boolean;
  onToggle: () => void;
};

/** A product to check or uncheck with a tap: an empty circle until it is in the cart, then a check. */
export function ProductRow({ label, checked, onToggle }: ProductRowProps) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      className="flex w-full min-w-0 items-center gap-3 rounded-md px-2 py-3 text-left transition-colors hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
      onClick={onToggle}
    >
      {checked ? (
        <CircleCheckIcon className="size-5 shrink-0 text-primary" aria-hidden />
      ) : (
        <CircleIcon className="size-5 shrink-0 text-muted-foreground" aria-hidden />
      )}
      <span className={cn('min-w-0 break-words', checked && 'text-muted-foreground line-through')}>
        {label}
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
