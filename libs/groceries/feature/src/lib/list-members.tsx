import { ShareMembers } from '@javel/auth-feature';
import { useRemoveGroceryListShare } from '@javel/groceries-data';
import type { GroceryListDetail } from '@javel/groceries-utils';
import { useTranslation } from '@javel/shared-i18n';

/** Who uses a shared list; shows nothing when it is not shared. */
export function ListMembers({ list }: { list: GroceryListDetail }) {
  const { t } = useTranslation('groceries');
  const removeShare = useRemoveGroceryListShare(list.id);

  return (
    <ShareMembers
      sharing={list}
      ownerLabel={t('members.owner')}
      removeDescription={t('members.removeDescription')}
      onRemove={removeShare.mutateAsync}
    />
  );
}
