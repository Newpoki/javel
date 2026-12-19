import { useTranslation } from '@javel/shared-i18n';
import { Progress } from '@javel/shared-ui/components/progress';
import { Skeleton } from '@javel/shared-ui/components/skeleton';
import { cn } from '@javel/shared-utils';
import type { Cleanliness, CleanlinessState } from '@javel/tidy-utils';

const COLORS: Record<CleanlinessState, string> = {
  shiny: 'bg-success',
  fair: 'bg-warning',
  dirty: 'bg-danger',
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
        className="h-2"
        indicatorClassName={COLORS[state]}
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
