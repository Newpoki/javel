import { cn } from 'cn';
import * as React from 'react';

/** Pairs of labels and values, one per row, separated by lines. */
function DescriptionList({ className, ...props }: React.ComponentProps<'dl'>) {
  return (
    <dl
      data-slot="description-list"
      className={cn('divide-y border-y text-sm', className)}
      {...props}
    />
  );
}

/** A row of a {@link DescriptionList}; its children are the value. */
function DescriptionItem({
  term,
  className,
  children,
  ...props
}: React.ComponentProps<'div'> & { term: React.ReactNode }) {
  return (
    <div
      data-slot="description-item"
      className={cn('flex items-center justify-between gap-8 py-4', className)}
      {...props}
    >
      <dt className="font-medium">{term}</dt>
      <dd className="text-right text-muted-foreground">{children}</dd>
    </div>
  );
}

export { DescriptionItem, DescriptionList };
