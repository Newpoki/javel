import { useRemoveAccountShare, useShareAccount } from '@javel/accountant-data';
import type { AccountDetail } from '@javel/accountant-utils';
import { ShareDrawer } from '@javel/auth-feature';
import { useTranslation } from '@javel/shared-i18n';
import { SHARE_MAX_MEMBERS } from '@javel/shared-utils/sharing';

export type ShareAccountDrawerProps = {
  account: AccountDetail;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/** Drawer sharing an account with other people, and showing those who have access to it. */
export function ShareAccountDrawer({ account, open, onOpenChange }: ShareAccountDrawerProps) {
  const { t } = useTranslation('accountant');
  const share = useShareAccount(account.id);
  const removeShare = useRemoveAccountShare(account.id);

  return (
    <ShareDrawer
      open={open}
      onOpenChange={onOpenChange}
      sharing={{ ...account, owner: account.holder }}
      title={t('share.title')}
      description={t('share.description')}
      tooManyError={t('share.tooMany', { max: SHARE_MAX_MEMBERS })}
      failedError={(email) => t('share.failed', { email })}
      ownerLabel={t('share.owner')}
      removeDescription={t('share.removeDescription')}
      onShare={(email) => share.mutateAsync([email])}
      onRemove={removeShare.mutateAsync}
    />
  );
}
