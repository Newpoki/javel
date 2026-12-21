import { useDeleteAccount } from '@javel/accountant-data';
import { useNavigate } from '@javel/accountant-router';
import type { AccountDetail } from '@javel/accountant-utils';
import { useTranslation } from '@javel/shared-i18n';
import { ConfirmDeleteDialog } from '@javel/shared-ui/components/confirm-delete-dialog';
import { OptionsMenu } from '@javel/shared-ui/components/options-menu';
import { Sheet } from '@javel/shared-ui/components/sheet';
import { toast } from '@javel/shared-ui/components/sonner';
import {
  HistoryIcon,
  LogOutIcon,
  RepeatIcon,
  SheetIcon,
  TagsIcon,
  UserPlusIcon,
} from 'lucide-react';
import { useState } from 'react';

import { EditAccountForm } from './account-form.tsx';
import { ExportSheet, useIsExportResumed } from './export-sheet.tsx';
import { LeaveAccountDialog } from './leave-account-dialog.tsx';
import { ShareAccountDrawer } from './share-account-drawer.tsx';

/**
 * Button opening the options of an account: edit it, see its recurrences, tags or history, share
 * it, export it, and delete it. A guest neither shares nor deletes an account shared with them, but leaves it.
 */
export function AccountMenu({ account }: { account: AccountDetail }) {
  const { t } = useTranslation('accountant');
  const navigate = useNavigate();
  const deleteAccount = useDeleteAccount();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [sharing, setSharing] = useState(false);
  const isOwner = account.role === 'owner';
  const [exporting, setExporting] = useState(useIsExportResumed());

  const confirmDeletion = async () => {
    try {
      // First, for the page not to look for an account that is gone.
      await navigate({ to: '/accounts' });
      await deleteAccount.mutateAsync(account.id);
    } catch {
      toast.error(t('account.deleteFailed'));
    }
  };

  return (
    <>
      <OptionsMenu
        label={t('account.menu')}
        description={t(isOwner ? 'account.menuDescription' : 'account.menuDescriptionGuest')}
        edit={{
          label: t('account.edit'),
          onSelect: () => {
            setEditing(true);
          },
        }}
        options={[
          {
            label: t('recurrences.open'),
            icon: RepeatIcon,
            onSelect: () => {
              void navigate({
                to: '/accounts/$accountId/recurrences',
                params: { accountId: account.id },
              });
            },
          },
          {
            label: t('tags.open'),
            icon: TagsIcon,
            onSelect: () => {
              void navigate({ to: '/accounts/$accountId/tags', params: { accountId: account.id } });
            },
          },
          {
            label: t('history.open'),
            icon: HistoryIcon,
            onSelect: () => {
              void navigate({
                to: '/accounts/$accountId/history',
                params: { accountId: account.id },
              });
            },
          },
          ...(isOwner
            ? [
                {
                  label: t('share.open'),
                  icon: UserPlusIcon,
                  onSelect: () => {
                    setSharing(true);
                  },
                },
              ]
            : []),
          {
            label: t('export.open'),
            icon: SheetIcon,
            onSelect: () => {
              setExporting(true);
            },
          },
        ]}
        remove={{
          label: isOwner ? t('account.delete') : t('leave.open'),
          ...(isOwner ? {} : { icon: LogOutIcon }),
          onSelect: () => {
            setDeleting(true);
          },
        }}
      />
      <Sheet open={editing} onOpenChange={setEditing}>
        <EditAccountForm
          account={account}
          onDone={() => {
            setEditing(false);
          }}
        />
      </Sheet>
      <ExportSheet account={account} open={exporting} onOpenChange={setExporting} />
      {isOwner ? (
        <>
          <ShareAccountDrawer account={account} open={sharing} onOpenChange={setSharing} />
          <ConfirmDeleteDialog
            title={t('account.deleteTitle', { name: account.name })}
            description={t('account.deleteDescription')}
            open={deleting}
            onOpenChange={setDeleting}
            onConfirm={() => {
              void confirmDeletion();
            }}
          />
        </>
      ) : (
        <LeaveAccountDialog account={account} open={deleting} onOpenChange={setDeleting} />
      )}
    </>
  );
}
