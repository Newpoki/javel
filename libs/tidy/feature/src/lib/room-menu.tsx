import { useLocale, useTranslation } from '@javel/shared-i18n';
import { Button } from '@javel/shared-ui/components/button';
import { ConfirmDeleteDialog } from '@javel/shared-ui/components/confirm-delete-dialog';
import {
  ResponsiveDialogDescription,
  ResponsiveDialogHeader,
  ResponsiveDialogTitle,
} from '@javel/shared-ui/components/responsive-dialog';
import { toast } from '@javel/shared-ui/components/sonner';
import { useDeleteRoom, useRenameRoom } from '@javel/tidy-data';
import { useNavigate } from '@javel/tidy-router';
import { tidyNameSchema, type TidyRoom } from '@javel/tidy-utils';
import { EllipsisVerticalIcon, PencilIcon, Trash2Icon } from 'lucide-react';
import { useState } from 'react';

import { NameField } from './name-field.tsx';
import { Sheet, SheetForm } from './sheet.tsx';
import { useLocalizedName } from './use-localized-name.ts';

/** Button opening the options of a room: rename or delete it. */
export function RoomMenu({ room }: { room: TidyRoom }) {
  const { t } = useTranslation('tidy');
  const name = useLocalizedName()(room.name);
  const navigate = useNavigate();
  const deleteRoom = useDeleteRoom();
  const [open, setOpen] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [deleting, setDeleting] = useState(false);

  /** Closes the menu, then opens the chosen option. */
  const choose = (option: (open: boolean) => void) => () => {
    setOpen(false);
    option(true);
  };

  const confirmDeletion = async () => {
    try {
      // First, for the page not to look for a room that is gone.
      await navigate({ to: '/rooms' });
      await deleteRoom.mutateAsync(room.id);
    } catch {
      toast.error(t('room.deleteFailed'));
    }
  };

  return (
    <>
      <Button
        variant="ghost"
        size="icon-lg"
        className="-mr-2 shrink-0"
        aria-label={t('room.menu')}
        onClick={() => {
          setOpen(true);
        }}
      >
        <EllipsisVerticalIcon aria-hidden />
      </Button>

      <Sheet open={open} onOpenChange={setOpen}>
        <ResponsiveDialogHeader className="sr-only">
          <ResponsiveDialogTitle>{t('room.menu')}</ResponsiveDialogTitle>
          <ResponsiveDialogDescription>{t('room.menuDescription')}</ResponsiveDialogDescription>
        </ResponsiveDialogHeader>
        <div className="flex flex-col p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
          <Button
            variant="ghost"
            size="lg"
            className="w-full justify-start"
            onClick={choose(setRenaming)}
          >
            <PencilIcon aria-hidden />
            {t('room.rename')}
          </Button>
          <Button
            variant="ghost"
            size="lg"
            className="w-full justify-start text-destructive hover:bg-destructive/10 hover:text-destructive dark:hover:bg-destructive/20"
            onClick={choose(setDeleting)}
          >
            <Trash2Icon aria-hidden />
            {t('room.delete')}
          </Button>
        </div>
      </Sheet>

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
