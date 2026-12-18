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

export type ConfirmDeleteDialogProps = {
  title: string;
  description: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Whether the deletion is under way. */
  pending?: boolean;
  /** Deletes; the dialog stays open until the caller closes it. */
  onConfirm: () => void;
};

/** Asks to confirm a deletion, of a list or of a product. */
export function ConfirmDeleteDialog({
  title,
  description,
  open,
  onOpenChange,
  pending = false,
  onConfirm,
}: ConfirmDeleteDialogProps) {
  const { t } = useTranslation('groceries');

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>{t('delete.cancel')}</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={pending}
            onClick={(event) => {
              event.preventDefault();
              onConfirm();
            }}
          >
            {t('delete.confirm')}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
