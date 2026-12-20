import { useLocale, useTranslation } from '@javel/shared-i18n';
import { Button } from '@javel/shared-ui/components/button';
import { ConfirmDeleteDialog } from '@javel/shared-ui/components/confirm-delete-dialog';
import { OptionsMenu } from '@javel/shared-ui/components/options-menu';
import { Sheet, SheetForm } from '@javel/shared-ui/components/sheet';
import { toast } from '@javel/shared-ui/components/sonner';
import { useDeleteRoom, useRenameRoom } from '@javel/tidy-data';
import { useNavigate } from '@javel/tidy-router';
import { tidyNameSchema, type TidyRoom } from '@javel/tidy-utils';
import { useState } from 'react';

import { NameField } from './name-field.tsx';
import { useLocalizedName } from './use-localized-name.ts';

/** Button opening the options of a room: rename or delete it. */
export function RoomMenu({ room }: { room: TidyRoom }) {
  const { t } = useTranslation('tidy');
  const name = useLocalizedName()(room.name);
  const navigate = useNavigate();
  const deleteRoom = useDeleteRoom();
  const [renaming, setRenaming] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const confirmDeletion = async () => {
    try {
      // First, for the page not to look for a room that is gone.
      await navigate({ to: '/houses/$houseId', params: { houseId: room.houseId } });
      await deleteRoom.mutateAsync(room.id);
    } catch {
      toast.error(t('room.deleteFailed'));
    }
  };

  return (
    <>
      <OptionsMenu
        label={t('room.menu')}
        description={t('room.menuDescription')}
        edit={{
          label: t('room.rename'),
          onSelect: () => {
            setRenaming(true);
          },
        }}
        remove={{
          label: t('room.delete'),
          onSelect: () => {
            setDeleting(true);
          },
        }}
      />
      <Sheet open={renaming} onOpenChange={setRenaming}>
        <RenameForm
          room={room}
          onRenamed={() => {
            setRenaming(false);
          }}
        />
      </Sheet>
      <ConfirmDeleteDialog
        title={t('room.deleteTitle', { name })}
        description={t('room.deleteDescription')}
        open={deleting}
        onOpenChange={setDeleting}
        onConfirm={() => {
          void confirmDeletion();
        }}
      />
    </>
  );
}

function RenameForm({ room, onRenamed }: { room: TidyRoom; onRenamed: () => void }) {
  const { t } = useTranslation('tidy');
  const { locale } = useLocale();
  const nameOf = useLocalizedName();
  const renameRoom = useRenameRoom(room.id);
  const [name, setName] = useState(nameOf(room.name));
  const canSave = tidyNameSchema.safeParse(name).success && !renameRoom.isPending;

  const submit = async () => {
    if (!canSave) {
      return;
    }
    try {
      await renameRoom.mutateAsync({ name: name.trim(), locale });
    } catch {
      toast.error(t('room.renameFailed'));
      return;
    }
    onRenamed();
  };

  return (
    <SheetForm
      title={t('room.renameTitle')}
      description={t('room.renameTitle')}
      onSubmit={() => {
        void submit();
      }}
      footer={
        <Button type="submit" size="lg" className="w-full" disabled={!canSave}>
          {t('room.save')}
        </Button>
      }
    >
      <NameField label={t('addRoom.name')} value={name} onChange={setName} />
    </SheetForm>
  );
}
