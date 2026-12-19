import { useTranslation } from '@javel/shared-i18n';
import { toast } from '@javel/shared-ui/components/sonner';
import { cn } from '@javel/shared-utils';
import { useCompleteTask } from '@javel/tidy-data';
import type { TidyTask } from '@javel/tidy-utils';
import { ChevronLeftIcon, ClockIcon, SettingsIcon } from 'lucide-react';
import { useState, type ComponentProps } from 'react';

import { CompletionDateDrawer } from './completion-date-drawer.tsx';
import { EditTaskDrawer } from './edit-task-drawer.tsx';
import { TASK_HEIGHT_CLASS } from './task-card.tsx';
import { useLocalizedName } from './use-localized-name.ts';

export type TaskActionsProps = {
  task: TidyTask;
  roomId: string;
  /** Shows the task again. */
  onClose: () => void;
};

/**
 * What can be done with a task, in place of its card: go back to it, mark it as done now (the
 * largest, being the most common), tell when it was done, or edit it.
 */
export function TaskActions({ task, roomId, onClose }: TaskActionsProps) {
  const { t } = useTranslation('tidy');
  const name = useLocalizedName()(task.name);
  const completeTask = useCompleteTask();
  const [choosingDate, setChoosingDate] = useState(false);
  const [editing, setEditing] = useState(false);

  const complete = (doneAt?: Date) => {
    completeTask
      .mutateAsync({ taskId: task.id, ...(doneAt === undefined ? {} : { doneAt }) })
      .catch(() => {
        toast.error(t('task.saveFailed'));
      });
    onClose();
  };

  return (
    <div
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
      <ActionButton
        className="flex-1 bg-pastel-green text-lg font-semibold"
        // The button of the card, which had the focus, is gone.
        autoFocus
        onClick={() => {
          complete();
        }}
      >
        {t('task.done')}
      </ActionButton>
      <ActionButton
        className="w-14 bg-pastel-orange"
        aria-label={t('task.pickDate')}
        onClick={() => {
          setChoosingDate(true);
        }}
      >
        <ClockIcon aria-hidden />
      </ActionButton>
      <ActionButton
        className="w-14 bg-pastel-yellow"
        aria-label={t('task.edit')}
        onClick={() => {
          setEditing(true);
        }}
      >
        <SettingsIcon aria-hidden />
      </ActionButton>

      <CompletionDateDrawer
        task={task}
        open={choosingDate}
        onOpenChange={setChoosingDate}
        onSelect={complete}
      />
      <EditTaskDrawer
        task={task}
        roomId={roomId}
        open={editing}
        onOpenChange={setEditing}
        onDone={onClose}
      />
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
