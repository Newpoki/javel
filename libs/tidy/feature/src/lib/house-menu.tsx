import { ShareMembers } from '@javel/auth-feature';
import { useTranslation } from '@javel/shared-i18n';
import { ConfirmDeleteDialog } from '@javel/shared-ui/components/confirm-delete-dialog';
import { OptionsMenu } from '@javel/shared-ui/components/options-menu';
import { Sheet } from '@javel/shared-ui/components/sheet';
import { toast } from '@javel/shared-ui/components/sonner';
import {
  useDeleteHouse,
  useHouseSharing,
  useLeaveHouse,
  useRemoveHouseShare,
} from '@javel/tidy-data';
import { useNavigate } from '@javel/tidy-router';
import type { TidyHouse } from '@javel/tidy-utils';
import { LogOutIcon } from 'lucide-react';
import { useState } from 'react';

import { HouseForm } from './house-form.tsx';

export type HouseMenuProps = { house: TidyHouse; className?: string };

/**
 * Button opening the options of a house, and who uses it when it is shared. Its owner edits or
 * deletes it; a guest can only leave it.
 */
export function HouseMenu(props: HouseMenuProps) {
  return props.house.role === 'owner' ? <OwnerMenu {...props} /> : <GuestMenu {...props} />;
}

function OwnerMenu({ house, className }: HouseMenuProps) {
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
        edit={{
          label: t('house.edit'),
          onSelect: () => {
            setEditing(true);
          },
        }}
        remove={{
          label: t('house.delete'),
          onSelect: () => {
            setDeleting(true);
          },
        }}
      >
        {house.shared && <HouseMembers houseId={house.id} />}
      </OptionsMenu>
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

function GuestMenu({ house, className }: HouseMenuProps) {
  const { t } = useTranslation('tidy');
  const navigate = useNavigate();
  const leaveHouse = useLeaveHouse();
  const [leaving, setLeaving] = useState(false);

  const confirmLeaving = async () => {
    try {
      // First, for the page not to look for a house that is gone.
      await navigate({ to: '/houses' });
      await leaveHouse.mutateAsync(house.id);
      toast.success(t('leaveHouse.left'));
    } catch {
      toast.error(t('leaveHouse.failed'));
    }
  };

  return (
    <>
      <OptionsMenu
        className={className}
        label={t('house.menu')}
        description={t('house.menuGuestDescription')}
        remove={{
          label: t('leaveHouse.open'),
          icon: LogOutIcon,
          onSelect: () => {
            setLeaving(true);
          },
        }}
      >
        <HouseMembers houseId={house.id} />
      </OptionsMenu>
      <ConfirmDeleteDialog
        title={t('leaveHouse.title', { name: house.name })}
        description={t('leaveHouse.description')}
        confirmLabel={t('leaveHouse.confirm')}
        open={leaving}
        onOpenChange={setLeaving}
        onConfirm={() => {
          void confirmLeaving();
        }}
      />
    </>
  );
}

/** Who uses a house, loaded when the menu opens. */
function HouseMembers({ houseId }: { houseId: string }) {
  const { t } = useTranslation('tidy');
  const sharing = useHouseSharing(houseId);
  const removeShare = useRemoveHouseShare(houseId);

  return sharing === undefined ? null : (
    <div className="p-2">
      <ShareMembers
        sharing={sharing}
        ownerLabel={t('shareHouse.owner')}
        removeDescription={t('shareHouse.removeDescription')}
        onRemove={removeShare.mutateAsync}
      />
    </div>
  );
}
