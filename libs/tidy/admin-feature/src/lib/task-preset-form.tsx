import { useTranslation } from '@javel/shared-i18n';
import { MultiCombobox } from '@javel/shared-ui/components/combobox';
import { Field, FieldLabel } from '@javel/shared-ui/components/field';
import { useCatalog, useDeleteTaskPreset, useSaveTaskPreset } from '@javel/tidy-data';
import {
  DifficultyField,
  draftFrequency,
  FrequencyFields,
  readFrequency,
  useLocalizedName,
} from '@javel/tidy-feature';
import { DEFAULT_DIFFICULTY, type TaskPreset } from '@javel/tidy-utils';
import { useId, useState } from 'react';

import { AdminForm, isValidName, trimName } from './admin-form.tsx';

export type TaskPresetFormProps = {
  /** The task to edit; undefined to add one. */
  preset: TaskPreset | undefined;
  /** Called once the task is saved or deleted. */
  onDone: () => void;
};

/** Adds, edits or deletes a task of the catalogue, offered in at least one room. */
export function TaskPresetForm({ preset, onDone }: TaskPresetFormProps) {
  const { t } = useTranslation('tidyAdmin');
  const nameOf = useLocalizedName();
  const { roomTypes } = useCatalog();
  const save = useSaveTaskPreset(preset?.id);
  const remove = useDeleteTaskPreset();
  const roomsId = useId();
  const [name, setName] = useState(preset?.name ?? { fr: '', en: '' });
  const [roomTypeIds, setRoomTypeIds] = useState(preset?.roomTypeIds ?? []);
  const [draft, setDraft] = useState(
    draftFrequency(preset?.frequency ?? { every: 1, unit: 'WEEK' }),
  );
  const [difficulty, setDifficulty] = useState(preset?.difficulty ?? DEFAULT_DIFFICULTY);
  const [error, setError] = useState<string | null>(null);
  const frequency = readFrequency(draft);

  const submit = async () => {
    if (frequency === null) {
      return;
    }
    setError(null);
    try {
      await save.mutateAsync({ name: trimName(name), frequency, difficulty, roomTypeIds });
    } catch {
      setError(t('saveFailed'));
      return;
    }
    onDone();
  };

  const confirmDeletion = async (id: string) => {
    setError(null);
    try {
      await remove.mutateAsync(id);
    } catch {
      setError(t('deleteFailed'));
      return;
    }
    onDone();
  };

  return (
    <AdminForm
      title={preset === undefined ? t('tasks.add') : t('tasks.edit')}
      description={t('tasks.formDescription')}
      name={name}
      onNameChange={setName}
      canSave={isValidName(name) && frequency !== null && roomTypeIds.length > 0 && !save.isPending}
      onSubmit={() => {
        void submit();
      }}
      error={error}
      deletion={
        preset === undefined
          ? undefined
          : {
              label: t('tasks.delete'),
              title: t('tasks.deleteTitle', { name: nameOf(preset.name) }),
              description: t('tasks.deleteDescription'),
              pending: remove.isPending,
              onConfirm: () => confirmDeletion(preset.id),
            }
      }
    >
      <Field>
        <FieldLabel htmlFor={roomsId}>{t('tasks.rooms')}</FieldLabel>
        <MultiCombobox
          id={roomsId}
          options={roomTypes.map((type) => ({ value: type.id, label: nameOf(type.name) }))}
          values={roomTypeIds}
          onValuesChange={setRoomTypeIds}
          placeholder={t('tasks.roomsPlaceholder')}
        />
      </Field>
      <div className="flex flex-col gap-2">
        <span className="text-sm leading-snug font-medium" aria-hidden>
          {t('tasks.frequency')}
        </span>
        <FrequencyFields value={draft} onChange={setDraft} label={t('tasks.frequency')} />
      </div>
      <DifficultyField value={difficulty} onChange={setDifficulty} label={t('tasks.difficulty')} />
    </AdminForm>
  );
}
