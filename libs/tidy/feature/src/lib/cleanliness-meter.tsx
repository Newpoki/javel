import { useTranslation } from '@javel/shared-i18n';
import { Progress } from '@javel/shared-ui/components/progress';
import { Skeleton } from '@javel/shared-ui/components/skeleton';
import { cn } from '@javel/shared-utils';
import type { Cleanliness, CleanlinessState } from '@javel/tidy-utils';

/** The bar and, in a lighter shade, what is behind it: an empty bar still alarms. */
const COLORS: Record<CleanlinessState, { bar: string; track: string }> = {
  shiny: { bar: 'bg-success', track: 'bg-success/30' },
  fair: { bar: 'bg-warning', track: 'bg-warning/30' },
  dirty: { bar: 'bg-danger', track: 'bg-danger/30' },
};

/** The same width everywhere, so that the bars of a list line up. */
const WIDTH = 'w-32 shrink-0 sm:w-40';

export type CleanlinessMeterProps = {
  cleanliness: Cleanliness;
  /** What the bar is about, for screen readers. */
  label: string;
  className?: string;
};

/** How clean something is: a bar emptying until the next cleaning, with its state below. */
export function CleanlinessMeter({ cleanliness, label, className }: CleanlinessMeterProps) {
  const { t } = useTranslation('tidy');
  const { remaining, state } = cleanliness;

  return (
    <div className={cn('flex flex-col items-center gap-1.5', WIDTH, className)}>
      <Progress
        className={cn('h-2', COLORS[state].track)}
        indicatorClassName={COLORS[state].bar}
        value={remaining * 100}
        aria-label={label}
        aria-valuetext={t(`cleanliness.${state}`)}
      />
      <span className="text-xs text-muted-foreground" aria-hidden>
        {t(`cleanliness.${state}`)}
      </span>
    </div>
  );
}

/** Placeholder of {@link CleanlinessMeter}. */
export function CleanlinessMeterSkeleton() {
  return (
    <div className={cn('flex flex-col items-center gap-1.5', WIDTH)}>
      <Skeleton className="h-2 w-full rounded-full" />
      <Skeleton className="h-4 w-20" />
    </div>
  );
}
