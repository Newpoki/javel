import { useTranslation } from '@javel/shared-i18n';
import { Badge } from '@javel/shared-ui/components/badge';
import { cn } from '@javel/shared-utils';
import type { Difficulty } from '@javel/tidy-utils';

import { CoinIcon } from './coin-icon.tsx';

const COLORS: Record<Difficulty, string> = {
  EASY: 'bg-green-100 text-green-800 dark:bg-green-900/50 dark:text-green-300',
  MEDIUM: 'bg-orange-100 text-orange-800 dark:bg-orange-900/50 dark:text-orange-300',
  HARD: 'bg-red-100 text-red-800 dark:bg-red-900/50 dark:text-red-300',
};

export type DifficultyChipProps = {
  difficulty: Difficulty;
  /** What it earns or earned; only the difficulty shows without any. */
  points: number;
  /** Whether the points can be earned now; greyed out otherwise. */
  available?: boolean;
  /** Makes the coin jump and spin once, unless animations are to be reduced. */
  celebrated?: boolean;
  /** Called once the coin has landed. */
  onCelebrated?: () => void;
};

/** How hard a task is, and the points that go with it. */
export function DifficultyChip({
  difficulty,
  points,
  available = true,
  celebrated = false,
  onCelebrated,
}: DifficultyChipProps) {
  const { t } = useTranslation('tidy');
  const isColoured = points > 0 && (available || celebrated);

  return (
    <Badge
      className={cn('gap-1', isColoured ? COLORS[difficulty] : 'bg-muted text-muted-foreground')}
    >
      {t(`difficulty.${difficulty}`)}
      {points > 0 && (
        <span className="flex items-center gap-0.5 tabular-nums" aria-hidden>
          {`+${String(points)}`}
          <CoinIcon
            className={cn(
              'size-3.5',
              !isColoured && 'opacity-60 grayscale',
              celebrated && 'animate-coin-jump motion-reduce:animate-none',
            )}
            onAnimationEnd={onCelebrated}
          />
        </span>
      )}
      <span className="sr-only">{t('difficulty.points', { count: points })}</span>
    </Badge>
  );
}
