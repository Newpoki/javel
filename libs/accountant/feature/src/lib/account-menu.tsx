import { useDeleteAccount } from '@javel/accountant-data';
import { useNavigate } from '@javel/accountant-router';
import type { AccountDetail } from '@javel/accountant-utils';
import { useTranslation } from '@javel/shared-i18n';
import { ConfirmDeleteDialog } from '@javel/shared-ui/components/confirm-delete-dialog';
import { OptionsMenu } from '@javel/shared-ui/components/options-menu';
import { Sheet } from '@javel/shared-ui/components/sheet';
import { toast } from '@javel/shared-ui/components/sonner';
import { RepeatIcon, SheetIcon, TagsIcon } from 'lucide-react';
import { useState } from 'react';

import { EditAccountForm } from './account-form.tsx';
import { ExportSheet, useIsExportResumed } from './export-sheet.tsx';

/** Button opening the options of an account: edit it, see its recurrences or tags, export it or delete it. */
export function AccountMenu({ account }: { account: AccountDetail }) {
  const { t } = useTranslation('accountant');
  const navigate = useNavigate();
  const deleteAccount = useDeleteAccount();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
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
        description={t('account.menuDescription')}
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
            label: t('export.open'),
            icon: SheetIcon,
            onSelect: () => {
              setExporting(true);
            },
          },
        ]}
        remove={{
          label: t('account.delete'),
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
  );
}
