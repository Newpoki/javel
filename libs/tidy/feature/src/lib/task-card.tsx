import { useLocale, useTranslation } from '@javel/shared-i18n';
import { Card, CardTitle } from '@javel/shared-ui/components/card';
import { Skeleton } from '@javel/shared-ui/components/skeleton';
import { formatDay } from '@javel/shared-utils/days';
import { DIFFICULTY_POINTS, taskCleanliness, type TidyTask } from '@javel/tidy-utils';

import { CleanlinessMeter, CleanlinessMeterSkeleton } from './cleanliness-meter.tsx';
import { DifficultyChip } from './difficulty-chip.tsx';
import { formatTimeUntil } from './format-time.ts';
import { useFrequencyText } from './use-frequency-text.ts';
import { useLocalizedName } from './use-localized-name.ts';

/** Height shared by a task and its actions, which take its place. */
export const TASK_HEIGHT_CLASS = 'min-h-28';

export type TaskCardProps = {
  task: TidyTask;
  now: Date;
  /** Whether it just earned points, which its coin celebrates. */
  celebrated: boolean;
  /** Called once the celebration is over. */
  onCelebrated: () => void;
  /** Shows the actions of the task instead. */
  onOpen: () => void;
};

/** A task of a room: when it was last done, how often to do it, the points it earns, and how it is now. */
export function TaskCard({ task, now, celebrated, onCelebrated, onOpen }: TaskCardProps) {
  const { t } = useTranslation('tidy');
  const { locale } = useLocale();
  const name = useLocalizedName()(task.name);
  const frequencyText = useFrequencyText();
  const pointsFrom = new Date(task.pointsFrom);
  // `now` is late on a task just done.
  const clock = new Date(Math.max(now.getTime(), Date.parse(task.lastDoneAt)));
  const hasPoints = clock >= pointsFrom;

  return (
    <Card
      className={`${TASK_HEIGHT_CLASS} relative justify-center gap-1 px-4 py-3 transition-colors hover:bg-muted/50 has-[button:focus-visible]:ring-3 has-[button:focus-visible]:ring-ring/50`}
    >
      <div className="flex items-start justify-between gap-3">
        <CardTitle className="min-w-0">
          <h2>
            {/* The button covers the whole card. */}
            <button
              type="button"
              className="line-clamp-2 cursor-pointer text-left break-words outline-none after:absolute after:inset-0"
              onClick={onOpen}
            >
              {name}
            </button>
          </h2>
        </CardTitle>
        <DifficultyChip
          difficulty={task.difficulty}
          points={DIFFICULTY_POINTS[task.difficulty]}
          available={hasPoints}
          celebrated={celebrated}
          onCelebrated={onCelebrated}
        />
      </div>
      <div className="flex items-center gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <p className="text-xs font-medium text-highlight">
            {t('task.lastDone', { date: formatDay(new Date(task.lastDoneAt), locale, now) })}
          </p>
          <p className="text-xs text-muted-foreground">{frequencyText(task.frequency)}</p>
          {!hasPoints && (
            <p className="text-xs text-muted-foreground">
              {t('task.pointsAgain', { when: formatTimeUntil(pointsFrom, locale, clock) })}
            </p>
          )}
        </div>
        <CleanlinessMeter
          cleanliness={taskCleanliness(task, now)}
          label={t('cleanliness.task', { name })}
        />
      </div>
    </Card>
  );
}

/** Placeholder of {@link TaskCard}. */
export function TaskCardSkeleton() {
  return (
    <Card className={`${TASK_HEIGHT_CLASS} justify-center gap-1 px-4 py-3`}>
      <div className="flex items-start justify-between gap-3">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-5 w-24 rounded-full" />
      </div>
      <div className="flex items-center gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <Skeleton className="h-4 w-36 max-w-full" />
          <Skeleton className="h-4 w-20" />
        </div>
        <CleanlinessMeterSkeleton />
      </div>
    </Card>
  );
}
