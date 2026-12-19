import { useTranslation } from '@javel/shared-i18n';
import { ConfirmDeleteDialog } from '@javel/shared-ui/components/confirm-delete-dialog';
import { toast } from '@javel/shared-ui/components/sonner';
import { useDeleteHouse } from '@javel/tidy-data';
import { useNavigate } from '@javel/tidy-router';
import type { TidyHouse } from '@javel/tidy-utils';
import { useState } from 'react';

import { HouseForm } from './house-form.tsx';
import { OptionsMenu } from './options-menu.tsx';
import { Sheet } from './sheet.tsx';

/** Button opening the options of a house: edit or delete it. */
export function HouseMenu({ house, className }: { house: TidyHouse; className?: string }) {
  const { t } = useTranslation('tidy');
  const navigate = useNavigate();
  const deleteHouse = useDeleteHouse();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const confirmDeletion = async () => {
    try {
      // First, for the page not to look for a house that is gone.
      await navigate({ to: '/houses' });
      await deleteHouse.mutateAsync(house.id);
    } catch {
      toast.error(t('house.deleteFailed'));
    }
  };

  return (
    <>
      <OptionsMenu
        className={className}
        label={t('house.menu')}
        description={t('house.menuDescription')}
        editLabel={t('house.edit')}
        onEdit={() => {
          setEditing(true);
        }}
        deleteLabel={t('house.delete')}
        onDelete={() => {
          setDeleting(true);
        }}
      />
      <Sheet open={editing} onOpenChange={setEditing}>
        <HouseForm
          house={house}
          onDone={() => {
            setEditing(false);
          }}
        />
      </Sheet>
      <ConfirmDeleteDialog
        title={t('house.deleteTitle', { name: house.name })}
        description={t('house.deleteDescription')}
        open={deleting}
        onOpenChange={setDeleting}
        onConfirm={() => {
          void confirmDeletion();
        }}
      />
    </>
  );
}
