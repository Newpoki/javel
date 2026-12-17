import { useDeleteGroceryList } from '@javel/groceries-data';
import { useTranslation } from '@javel/shared-i18n';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@javel/shared-ui/components/alert-dialog';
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
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t('delete.title', { name: list.name })}</AlertDialogTitle>
          <AlertDialogDescription>{t('delete.description')}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={deleteList.isPending}>
            {t('delete.cancel')}
          </AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={deleteList.isPending}
            onClick={(event) => {
              // Stays open until the API answers.
              event.preventDefault();
              void confirm();
            }}
          >
            {t('delete.confirm')}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
