import { useDeleteGroceryList } from '@javel/groceries-data';
import { useTranslation } from '@javel/shared-i18n';
import { ConfirmDeleteDialog } from '@javel/shared-ui/components/confirm-delete-dialog';
import { toast } from '@javel/shared-ui/components/sonner';

export type DeleteGroceryListDialogProps = {
  list: { id: string; name: string };
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Called once the list is deleted, after the dialog closed. */
  onDeleted?: () => void;
};

/** Asks to confirm the deletion of a grocery list, then deletes it. */
export function DeleteGroceryListDialog({
  list,
  open,
  onOpenChange,
  onDeleted,
}: DeleteGroceryListDialogProps) {
  const { t } = useTranslation('groceries');
  const deleteList = useDeleteGroceryList();

  // Awaits the mutation rather than using mutate callbacks: the deleted list's
  // card unmounts this dialog before those callbacks would run.
  const confirm = async () => {
    try {
      await deleteList.mutateAsync(list.id);
    } catch {
      toast.error(t('delete.failed'));
      return;
    }
    toast.success(t('delete.deleted'));
    onOpenChange(false);
    onDeleted?.();
  };

  return (
    <ConfirmDeleteDialog
      title={t('delete.title', { name: list.name })}
      description={t('delete.description')}
      open={open}
      onOpenChange={onOpenChange}
      // Stays open until the API answers.
      pending={deleteList.isPending}
      onConfirm={() => {
        void confirm();
      }}
    />
  );
}
