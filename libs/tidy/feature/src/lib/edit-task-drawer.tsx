import { useLocale, useTranslation } from '@javel/shared-i18n';
import { Button } from '@javel/shared-ui/components/button';
import { Combobox } from '@javel/shared-ui/components/combobox';
import { ConfirmDeleteDialog } from '@javel/shared-ui/components/confirm-delete-dialog';
import { Field, FieldLabel } from '@javel/shared-ui/components/field';
import { Sheet, SheetForm } from '@javel/shared-ui/components/sheet';
import { toast } from '@javel/shared-ui/components/sonner';
import { useDeleteTask, useRooms, useUpdateTask } from '@javel/tidy-data';
import { tidyNameSchema, type TidyTask } from '@javel/tidy-utils';
import { Trash2Icon } from 'lucide-react';
import { useId, useState } from 'react';

import { DifficultyField } from './difficulty-field.tsx';
import { draftFrequency, FrequencyFields, readFrequency } from './frequency-fields.tsx';
import { NameField } from './name-field.tsx';
import { useLocalizedName } from './use-localized-name.ts';

export type EditTaskDrawerProps = {
  task: TidyTask;
  roomId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Called once the task is saved or deleted. */
  onDone: () => void;
};

/**
 * Changes a task of a room: its name, its room (in the same house), its frequency and its
 * difficulty, saved at once by the button at the top. What was done keeps the points it earned. Its last button deletes the task. The catalogue it comes from stays as it is.
 */
export function EditTaskDrawer({ task, roomId, open, onOpenChange, onDone }: EditTaskDrawerProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <TaskForm task={task} roomId={roomId} onDone={onDone} />
    </Sheet>
  );
}

function TaskForm({
  task,
  roomId: currentRoomId,
  onDone,
}: Pick<EditTaskDrawerProps, 'task' | 'roomId' | 'onDone'>) {
  const { t } = useTranslation('tidy');
  const { locale } = useLocale();
  const nameOf = useLocalizedName();
  const allRooms = useRooms();
  const house = allRooms.find(({ id }) => id === currentRoomId)?.houseId;
  const rooms = allRooms.filter(({ houseId }) => houseId === house);
  const updateTask = useUpdateTask(task.id);
  const deleteTask = useDeleteTask();
  const roomFieldId = useId();
  const [name, setName] = useState(nameOf(task.name));
  const [roomId, setRoomId] = useState(currentRoomId);
  const [draft, setDraft] = useState(draftFrequency(task.frequency));
  const [difficulty, setDifficulty] = useState(task.difficulty);
  const [deleting, setDeleting] = useState(false);
  const frequency = readFrequency(draft);
  const isValid = frequency !== null && tidyNameSchema.safeParse(name).success;

  const submit = async () => {
    if (!isValid || updateTask.isPending) {
      return;
    }
    try {
      await updateTask.mutateAsync({ name: name.trim(), locale, roomId, frequency, difficulty });
    } catch {
      toast.error(t('editTask.failed'));
      return;
    }
    onDone();
  };

  const confirmDeletion = () => {
    // The task leaves the room at once, and comes back if the API refuses.
    setDeleting(false);
    deleteTask.mutateAsync(task.id).catch(() => {
      toast.error(t('editTask.deleteFailed'));
    });
    onDone();
  };

  return (
    <SheetForm
      title={t('editTask.title')}
      description={t('editTask.description')}
      onSubmit={() => {
        void submit();
      }}
      headerAction={
        <Button type="submit" variant="ghost" size="lg" disabled={!isValid || updateTask.isPending}>
          {t('editTask.save')}
        </Button>
      }
    >
      <NameField label={t('editTask.name')} value={name} onChange={setName} />
      <Field>
        <FieldLabel htmlFor={roomFieldId}>{t('editTask.room')}</FieldLabel>
        <Combobox
          id={roomFieldId}
          options={rooms.map((room) => ({ value: room.id, label: nameOf(room.name) }))}
          value={roomId}
          onValueChange={setRoomId}
        />
      </Field>
      <div className="flex flex-col gap-2">
        <span className="text-sm leading-snug font-medium" aria-hidden>
          {t('frequency.label')}
        </span>
        <FrequencyFields value={draft} onChange={setDraft} label={t('frequency.label')} />
      </div>
      <DifficultyField value={difficulty} onChange={setDifficulty} label={t('difficulty.label')} />
      <div className="pt-4 pb-[env(safe-area-inset-bottom)]">
        <Button
          type="button"
          variant="destructive"
          size="lg"
          className="w-full"
          onClick={() => {
            setDeleting(true);
          }}
        >
          <Trash2Icon aria-hidden />
          {t('editTask.delete')}
        </Button>
      </div>
      <ConfirmDeleteDialog
        title={t('editTask.deleteTitle', { name: nameOf(task.name) })}
        description={t('editTask.deleteDescription')}
        open={deleting}
        onOpenChange={setDeleting}
        onConfirm={confirmDeletion}
      />
    </SheetForm>
  );
}
