import { useTranslation } from '@javel/shared-i18n';
import { toast } from '@javel/shared-ui/components/sonner';
import { throwConfetti } from '@javel/shared-ui/lib/confetti';
import { CELEBRATION_VIBRATION, TAP_VIBRATION, vibrate } from '@javel/shared-ui/lib/haptics';
import { cn } from '@javel/shared-utils';
import { localDay } from '@javel/shared-utils/days';
import { useCompleteTask } from '@javel/tidy-data';
import { earnsPoints, taskCleanliness, type TidyTask } from '@javel/tidy-utils';
import { ChevronLeftIcon, ClockIcon, SettingsIcon } from 'lucide-react';
import { useRef, useState, type ComponentProps } from 'react';

import { CompletionDateDrawer } from './completion-date-drawer.tsx';
import { EditTaskDrawer } from './edit-task-drawer.tsx';
import { TASK_HEIGHT_CLASS } from './task-card-skeleton.tsx';
import { useLocalizedName } from './use-localized-name.ts';

/**
 * Whether doing a task at `doneAt` deserves a celebration: it was done today, or its bar turns
 * green. Correcting a date in the past otherwise does not.
 */
function deservesCelebration(task: TidyTask, doneAt: Date): boolean {
  const now = new Date();
  const isGreen = (lastDoneAt: string) =>
    taskCleanliness({ ...task, lastDoneAt }, now).state === 'shiny';
  return (
    localDay(doneAt) === localDay(now) ||
    (isGreen(doneAt.toISOString()) && !isGreen(task.lastDoneAt))
  );
}

export type TaskActionsProps = {
  task: TidyTask;
  roomId: string;
  /** Whether the task can be edited, which guests cannot do. */
  canEdit: boolean;
  /** Called when doing the task deserves a celebration and earns points, before it shows again. */
  onCelebrate: () => void;
  /** Shows the task again. */
  onClose: () => void;
};

/**
 * What can be done with a task, in place of its card: go back to it, mark it as done now (the
 * largest, being the most common), tell when it was done, or edit it.
 */
export function TaskActions({ task, roomId, canEdit, onCelebrate, onClose }: TaskActionsProps) {
  const { t } = useTranslation('tidy');
  const name = useLocalizedName()(task.name);
  const completeTask = useCompleteTask();
  const actions = useRef<HTMLDivElement>(null);
  const [choosingDate, setChoosingDate] = useState(false);
  const [editing, setEditing] = useState(false);

  const complete = (doneAt?: Date) => {
    const moment = doneAt ?? new Date();
    const celebrate = deservesCelebration(task, moment);
    vibrate(celebrate ? CELEBRATION_VIBRATION : TAP_VIBRATION);
    if (celebrate && actions.current !== null) {
      throwConfetti(actions.current);
    }
    if (celebrate && earnsPoints(task, moment)) {
      onCelebrate();
    }
    completeTask
      .mutateAsync({ taskId: task.id, ...(doneAt === undefined ? {} : { doneAt }) })
      .catch(() => {
        toast.error(t('task.saveFailed'));
      });
    onClose();
  };

  return (
    <div
      ref={actions}
      role="group"
      aria-label={t('task.actions', { name })}
      className={cn(
        'flex animate-in overflow-hidden rounded-xl text-pastel-foreground duration-200 fade-in-0 slide-in-from-right-4',
        TASK_HEIGHT_CLASS,
      )}
    >
      <ActionButton className="w-14 bg-pastel-blue" aria-label={t('task.back')} onClick={onClose}>
        <ChevronLeftIcon aria-hidden />
      </ActionButton>
      <DoneButton
        onDone={() => {
          complete();
        }}
      />
      <ActionButton
        className="w-14 bg-pastel-orange"
        aria-label={t('task.pickDate')}
        onClick={() => {
          setChoosingDate(true);
        }}
      >
        <ClockIcon aria-hidden />
      </ActionButton>
      <CompletionDateDrawer
        task={task}
        open={choosingDate}
        onOpenChange={setChoosingDate}
        onSelect={complete}
      />
      {canEdit && (
        <>
          <ActionButton
            className="w-14 bg-pastel-yellow"
            aria-label={t('task.edit')}
            onClick={() => {
              setEditing(true);
            }}
          >
            <SettingsIcon aria-hidden />
          </ActionButton>
          <EditTaskDrawer
            task={task}
            roomId={roomId}
            open={editing}
            onOpenChange={setEditing}
            onDone={onClose}
          />
        </>
      )}
    </div>
  );
}

/**
 * Marks the task as done. The label of a hidden native switch lies over the button: tapping it is
 * the only way to get haptic feedback on iPhones. Keyboards and screen readers use the button.
 */
function DoneButton({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation('tidy');

  return (
    <div className="relative flex flex-1 hover:brightness-95 active:brightness-90 dark:hover:brightness-110">
      <ActionButton
        className="flex-1 bg-pastel-green text-lg font-semibold"
        // The button of the card, which had the focus, is gone.
        autoFocus
        onClick={onDone}
      >
        {t('task.done')}
      </ActionButton>
      <label className="absolute inset-0 cursor-pointer select-none" aria-hidden>
        <input type="checkbox" switch="" className="sr-only" tabIndex={-1} onChange={onDone} />
      </label>
    </div>
  );
}

function ActionButton({ className, ...props }: ComponentProps<'button'>) {
  return (
    <button
      type="button"
      className={cn(
        'grain flex cursor-pointer items-center justify-center outline-none hover:brightness-95 focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-inset active:brightness-90 dark:hover:brightness-110 [&_svg]:size-5',
        className,
      )}
      {...props}
    />
  );
}
