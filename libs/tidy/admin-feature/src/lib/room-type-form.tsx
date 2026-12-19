import { useTranslation } from '@javel/shared-i18n';
import { isRoomTypeInUse, useCatalog, useDeleteRoomType, useSaveRoomType } from '@javel/tidy-data';
import { useLocalizedName } from '@javel/tidy-feature';
import type { RoomType } from '@javel/tidy-utils';
import { useState } from 'react';

import { AdminForm, isValidName, trimName } from './admin-form.tsx';

export type RoomTypeFormProps = {
  /** The room to edit; undefined to add one. */
  roomType: RoomType | undefined;
  /** Called once the room is saved or deleted. */
  onDone: () => void;
};

/** Adds, edits or deletes a room of the catalogue. */
export function RoomTypeForm({ roomType, onDone }: RoomTypeFormProps) {
  const { t } = useTranslation('tidyAdmin');
  const nameOf = useLocalizedName();
  const { taskPresets } = useCatalog();
  const save = useSaveRoomType(roomType?.id);
  const remove = useDeleteRoomType();
  const [name, setName] = useState(roomType?.name ?? { fr: '', en: '' });
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setError(null);
    try {
      await save.mutateAsync({ name: trimName(name) });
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
    } catch (failure) {
      const tasks = taskPresets
        .filter(({ roomTypeIds }) => roomTypeIds.every((of) => of === id))
        .map((preset) => nameOf(preset.name))
        .join(', ');
      setError(isRoomTypeInUse(failure) ? t('rooms.inUse', { tasks }) : t('deleteFailed'));
      return;
    }
    onDone();
  };

  return (
    <AdminForm
      title={roomType === undefined ? t('rooms.add') : t('rooms.edit')}
      description={t('rooms.formDescription')}
      name={name}
      onNameChange={setName}
      canSave={isValidName(name) && !save.isPending}
      onSubmit={() => {
        void submit();
      }}
      error={error}
      deletion={
        roomType === undefined || roomType.isCustom
          ? undefined
          : {
              label: t('rooms.delete'),
              title: t('rooms.deleteTitle', { name: nameOf(roomType.name) }),
              description: t('rooms.deleteDescription'),
              pending: remove.isPending,
              onConfirm: () => confirmDeletion(roomType.id),
            }
      }
    />
  );
}
