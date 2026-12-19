import { useLocale, useTranslation } from '@javel/shared-i18n';
import { Card, CardTitle } from '@javel/shared-ui/components/card';
import { Skeleton } from '@javel/shared-ui/components/skeleton';
import { taskCleanliness, type TidyTask } from '@javel/tidy-utils';

import { CleanlinessMeter, CleanlinessMeterSkeleton } from './cleanliness-meter.tsx';
import { formatDay } from './format-day.ts';
import { useFrequencyText } from './use-frequency-text.ts';
import { useLocalizedName } from './use-localized-name.ts';

/** Height shared by a task and its actions, which take its place. */
export const TASK_HEIGHT_CLASS = 'min-h-28';

export type TaskCardProps = {
  task: TidyTask;
  now: Date;
  /** Shows the actions of the task instead. */
  onOpen: () => void;
};

/** A task of a room: when it was last done, how often to do it, and how it is now. */
export function TaskCard({ task, now, onOpen }: TaskCardProps) {
  const { t } = useTranslation('tidy');
  const { locale } = useLocale();
  const name = useLocalizedName()(task.name);
  const frequencyText = useFrequencyText();

  return (
    <Card
      className={`${TASK_HEIGHT_CLASS} relative flex-row items-center px-4 py-3 transition-colors hover:bg-muted/50 has-[button:focus-visible]:ring-3 has-[button:focus-visible]:ring-ring/50`}
    >
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <CardTitle>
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
        <p className="text-xs font-medium text-highlight">
          {t('task.lastDone', { date: formatDay(new Date(task.lastDoneAt), locale, now) })}
        </p>
        <p className="text-xs text-muted-foreground">{frequencyText(task.frequency)}</p>
      </div>
      <CleanlinessMeter
        cleanliness={taskCleanliness(task, now)}
        label={t('cleanliness.task', { name })}
      />
    </Card>
  );
}

/** Placeholder of {@link TaskCard}. */
export function TaskCardSkeleton() {
  return (
    <Card className={`${TASK_HEIGHT_CLASS} flex-row items-center px-4 py-3`}>
      <div className="flex flex-1 flex-col gap-1.5">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-4 w-40 max-w-full" />
        <Skeleton className="h-4 w-20" />
      </div>
      <CleanlinessMeterSkeleton />
    </Card>
  );
}
