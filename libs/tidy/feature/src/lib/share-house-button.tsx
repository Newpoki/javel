import { ShareDrawer } from '@javel/auth-feature';
import { useTranslation } from '@javel/shared-i18n';
import { Button } from '@javel/shared-ui/components/button';
import { cn } from '@javel/shared-utils';
import { SHARE_MAX_MEMBERS } from '@javel/shared-utils/sharing';
import { useHouseSharing, useRemoveHouseShare, useShareHouse } from '@javel/tidy-data';
import type { TidyHouse } from '@javel/tidy-utils';
import { UserPlusIcon } from 'lucide-react';
import { useState } from 'react';

/** Button opening the drawer which shares a house, and shows who has access to it. */
export function ShareHouseButton({ house, className }: { house: TidyHouse; className?: string }) {
  const { t } = useTranslation('tidy');
  const [open, setOpen] = useState(false);
  const share = useShareHouse(house.id);
  const removeShare = useRemoveHouseShare(house.id);

  return (
    <>
      <Button
        variant="ghost"
        size="icon-lg"
        className={cn('shrink-0', className)}
        aria-label={t('shareHouse.open')}
        onClick={() => {
          setOpen(true);
        }}
      >
        <UserPlusIcon aria-hidden />
      </Button>
      <ShareDrawer
        open={open}
        onOpenChange={setOpen}
        sharing={useHouseSharing(house.id, open)}
        title={t('shareHouse.open')}
        description={t('shareHouse.description')}
        tooManyError={t('shareHouse.tooMany', { max: SHARE_MAX_MEMBERS })}
        failedError={(email) => t('shareHouse.failed', { email })}
        ownerLabel={t('shareHouse.owner')}
        removeDescription={t('shareHouse.removeDescription')}
        onShare={share.mutateAsync}
        onRemove={removeShare.mutateAsync}
      />
    </>
  );
}
