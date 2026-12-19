import { cn } from 'cn';
import type * as React from 'react';

/** A vertical line holding dated entries, from the latest to the oldest. */
export function Timeline({ className, ...props }: React.ComponentProps<'ol'>) {
  return (
    <ol
      data-slot="timeline"
      className={cn(
        'mx-auto flex w-full max-w-2xl flex-col gap-8 border-l-2 border-foreground/25 pl-6 md:pl-10',
        className,
      )}
      {...props}
    />
  );
}

export type TimelineItemProps = React.ComponentProps<'li'> & {
  /** Classes of the dot, e.g. to line it up with the first text of the entry. */
  dotClassName?: string;
};

/** An entry of a {@link Timeline}, marked by a dot on its line. */
export function TimelineItem({ className, dotClassName, children, ...props }: TimelineItemProps) {
  return (
    <li data-slot="timeline-item" className={cn('relative', className)} {...props}>
      <span
        aria-hidden
        className={cn(
          'absolute top-7 -left-[25px] size-3 -translate-x-1/2 rounded-full bg-primary ring-4 ring-background md:-left-[41px]',
          dotClassName,
        )}
      />
      {children}
    </li>
  );
}
