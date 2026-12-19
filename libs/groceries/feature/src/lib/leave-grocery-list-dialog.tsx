import { useLeaveGroceryList } from '@javel/groceries-data';
import { useTranslation } from '@javel/shared-i18n';
import { ConfirmDeleteDialog } from '@javel/shared-ui/components/confirm-delete-dialog';
import { toast } from '@javel/shared-ui/components/sonner';

export type LeaveGroceryListDialogProps = {
  list: { id: string; name: string };
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Called once the user left the list, after the dialog closed. */
  onLeft: () => void;
};

/** Asks a guest to confirm that they leave a list shared with them, then leaves it. */
export function LeaveGroceryListDialog({
  list,
  open,
  onOpenChange,
  onLeft,
}: LeaveGroceryListDialogProps) {
  const { t } = useTranslation('groceries');
  const leave = useLeaveGroceryList();

  const confirm = async () => {
    try {
      await leave.mutateAsync(list.id);
    } catch {
      toast.error(t('leave.failed'));
      return;
    }
    toast.success(t('leave.left'));
    onOpenChange(false);
    onLeft();
  };

  return (
    <ConfirmDeleteDialog
      title={t('leave.title', { name: list.name })}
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
