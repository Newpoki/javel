import { useTranslation } from '@javel/shared-i18n';
import { Button } from '@javel/shared-ui/components/button';
import { SheetForm } from '@javel/shared-ui/components/sheet';
import { Skeleton } from '@javel/shared-ui/components/skeleton';
import { toast } from '@javel/shared-ui/components/sonner';
import { useAddTasks, useCatalogOnDemand } from '@javel/tidy-data';
import type { TidyRoom } from '@javel/tidy-utils';
import { CheckIcon } from 'lucide-react';
import { useState } from 'react';

import { CatalogError } from './catalog-error.tsx';
import { EMPTY_SELECTION, readSelection, TaskPicker } from './task-picker.tsx';
import { useLocalizedName } from './use-localized-name.ts';

const PLACEHOLDERS = ['first', 'second', 'third', 'fourth', 'fifth'] as const;

export type AddTasksFormProps = {
  room: TidyRoom;
  /** Called once the tasks are added, or when there is none to add. */
  onDone: () => void;
};

/**
 * Chooses tasks to add to a room, among those of the catalogue it does not have yet and those the
 * user names.
 */
export function AddTasksForm({ room, onDone }: AddTasksFormProps) {
  const { t } = useTranslation('tidy');
  const nameOf = useLocalizedName();
  const catalog = useCatalogOnDemand(true);
  const addTasks = useAddTasks();
  const [selection, setSelection] = useState(EMPTY_SELECTION);
  // As of the opening: the tasks just added stay in view while the drawer closes.
  const [taken] = useState(() => new Set(room.tasks.map(({ presetId }) => presetId)));
  const tasks = readSelection(selection);

  const customType = catalog.data?.roomTypes.find(({ isCustom }) => isCustom);
  // A room whose type was deleted is offered the same tasks as a custom one.
  const roomTypeId = room.roomTypeId ?? customType?.id ?? '';
  const presets = catalog.data?.taskPresets.filter(
    ({ id, roomTypeIds }) => roomTypeIds.includes(roomTypeId) && !taken.has(id),
  );

  const submit = async () => {
    if (tasks === null || addTasks.isPending) {
      return;
    }
    if (tasks.length > 0) {
      try {
        await addTasks.mutateAsync({ roomId: room.id, tasks });
      } catch {
        toast.error(t('addTasks.failed'));
        return;
      }
    }
    onDone();
  };

  return (
    <SheetForm
      title={t('addTasks.title', { name: nameOf(room.name) })}
      description={t('addTasks.description')}
      onSubmit={() => {
        void submit();
      }}
      footer={
        <Button
          type="submit"
          className="h-12 rounded-full px-5 text-base shadow-lg standalone:mr-3"
          disabled={tasks === null || addTasks.isPending}
        >
          <CheckIcon aria-hidden />
          {t('addTasks.done')}
        </Button>
      }
    >
      <p className="text-muted-foreground" aria-hidden>
        {t('addTasks.description')}
      </p>
      {catalog.isError && presets === undefined && (
        <CatalogError
          onRetry={() => {
            void catalog.refetch();
          }}
        />
      )}
      {catalog.isPending && (
        <ul className="flex flex-col gap-2" aria-busy="true">
          {PLACEHOLDERS.map((key) => (
            <li key={key}>
              <Skeleton className="h-13 w-full rounded-xl" />
            </li>
          ))}
        </ul>
      )}
      {presets !== undefined && (
        <TaskPicker presets={presets} selection={selection} onChange={setSelection} />
      )}
      {presets?.length === 0 && <p>{t('addTasks.none')}</p>}
    </SheetForm>
  );
}
