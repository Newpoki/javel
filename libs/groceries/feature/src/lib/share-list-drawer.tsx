import { ShareDrawer } from '@javel/auth-feature';
import {
  useGroceryListOnDemand,
  useRemoveGroceryListShare,
  useShareGroceryList,
} from '@javel/groceries-data';
import { useTranslation } from '@javel/shared-i18n';
import { SHARE_MAX_MEMBERS } from '@javel/shared-utils/sharing';

export type ShareListDrawerProps = {
  list: { id: string };
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/** Drawer sharing a list with other people, and showing those who have access to it. */
export function ShareListDrawer({ list, open, onOpenChange }: ShareListDrawerProps) {
  const { t } = useTranslation('groceries');
  const share = useShareGroceryList(list.id);
  const removeShare = useRemoveGroceryListShare(list.id);

  return (
    <ShareDrawer
      open={open}
      onOpenChange={onOpenChange}
      sharing={useGroceryListOnDemand(list.id, open)}
      title={t('share.title')}
      description={t('share.description')}
      tooManyError={t('share.tooMany', { max: SHARE_MAX_MEMBERS })}
      failedError={(email) => t('share.failed', { email })}
      ownerLabel={t('members.owner')}
      removeDescription={t('members.removeDescription')}
      onShare={(email) => share.mutateAsync([email])}
      onRemove={removeShare.mutateAsync}
    />
  );
}
