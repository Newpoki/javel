import { useLeaveAccount } from '@javel/accountant-data';
import { useNavigate } from '@javel/accountant-router';
import { useTranslation } from '@javel/shared-i18n';
import { ConfirmDeleteDialog } from '@javel/shared-ui/components/confirm-delete-dialog';
import { toast } from '@javel/shared-ui/components/sonner';

export type LeaveAccountDialogProps = {
  account: { id: string; name: string };
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/** Asks a guest to confirm that they leave an account shared with them, then leaves it. */
export function LeaveAccountDialog({ account, open, onOpenChange }: LeaveAccountDialogProps) {
  const { t } = useTranslation('accountant');
  const navigate = useNavigate();
  const leave = useLeaveAccount();

  const confirm = async () => {
    try {
      // First, for the page not to look for an account that is gone.
      await navigate({ to: '/accounts' });
      await leave.mutateAsync(account.id);
    } catch {
      toast.error(t('leave.failed'));
      return;
    }
    toast.success(t('leave.left'));
  };

  return (
    <ConfirmDeleteDialog
      title={t('leave.title', { name: account.name })}
      description={t('leave.description')}
      confirmLabel={t('leave.confirm')}
      open={open}
      onOpenChange={onOpenChange}
      pending={leave.isPending}
      onConfirm={() => {
        void confirm();
      }}
    />
  );
}
