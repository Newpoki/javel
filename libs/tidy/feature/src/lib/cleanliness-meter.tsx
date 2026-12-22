import { useTranslation } from '@javel/shared-i18n';
import { Progress } from '@javel/shared-ui/components/progress';
import { cn } from '@javel/shared-utils';
import type { Cleanliness, CleanlinessState } from '@javel/tidy-utils';

import { METER_WIDTH_CLASS } from './cleanliness-meter-skeleton.tsx';

/** The bar, what is behind it in a lighter shade (an empty bar still alarms), and the text. */
const COLORS: Record<CleanlinessState, { bar: string; track: string; text: string }> = {
  shiny: { bar: 'bg-success', track: 'bg-success/30', text: 'text-success' },
  fair: { bar: 'bg-warning', track: 'bg-warning/30', text: 'text-warning' },
  dirty: { bar: 'bg-danger', track: 'bg-danger/30', text: 'text-danger' },
};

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
    <div className={cn('flex flex-col items-center gap-1.5', METER_WIDTH_CLASS, className)}>
      <Progress
        className={cn('h-2', COLORS[state].track)}
        indicatorClassName={COLORS[state].bar}
        value={remaining * 100}
        aria-label={label}
        aria-valuetext={t(`cleanliness.${state}`)}
      />
      <span className={cn('text-xs font-medium', COLORS[state].text)} aria-hidden>
        {t(`cleanliness.${state}`)}
      </span>
    </div>
  );
}
