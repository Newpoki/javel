import { useTranslation } from '@javel/shared-i18n';
import { Badge } from '@javel/shared-ui/components/badge';
import { cn } from '@javel/shared-utils';
import { DIFFICULTY_POINTS, type Difficulty } from '@javel/tidy-utils';

import { CoinIcon } from './coin-icon.tsx';

const COLORS: Record<Difficulty, string> = {
  EASY: 'bg-green-100 text-green-800 dark:bg-green-900/50 dark:text-green-300',
  MEDIUM: 'bg-orange-100 text-orange-800 dark:bg-orange-900/50 dark:text-orange-300',
  HARD: 'bg-red-100 text-red-800 dark:bg-red-900/50 dark:text-red-300',
};

export type DifficultyChipProps = {
  difficulty: Difficulty;
  /** Makes the coin jump and spin once, unless animations are to be reduced. */
  celebrated?: boolean;
};

/** How hard a task is, and the points it earns each time it is done. */
export function DifficultyChip({ difficulty, celebrated = false }: DifficultyChipProps) {
  const { t } = useTranslation('tidy');
  const points = DIFFICULTY_POINTS[difficulty];

  return (
    <Badge className={cn('gap-1', COLORS[difficulty])}>
      {t(`difficulty.${difficulty}`)}
      <span className="flex items-center gap-0.5 tabular-nums" aria-hidden>
        {`+${String(points)}`}
        <CoinIcon
          className={cn('size-3.5', celebrated && 'animate-coin-jump motion-reduce:animate-none')}
        />
      </span>
      <span className="sr-only">{t('difficulty.points', { count: points })}</span>
    </Badge>
  );
}
