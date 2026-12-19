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
} from './alert-dialog.tsx';

export type ConfirmDeleteDialogProps = {
  title: string;
  description: string;
  /** Label of the button confirming; "Delete" by default. */
  confirmLabel?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Whether the deletion is under way. */
  pending?: boolean;
  /** Whether it can be confirmed, e.g. once what it deletes is known; true by default. */
  canConfirm?: boolean;
  /** Deletes; the dialog stays open until the caller closes it. */
  onConfirm: () => void;
};

/** Asks to confirm a deletion. */
export function ConfirmDeleteDialog({
  title,
  description,
  confirmLabel,
  open,
  onOpenChange,
  pending = false,
  canConfirm = true,
  onConfirm,
}: ConfirmDeleteDialogProps) {
  const { t } = useTranslation('common');

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>{t('confirmDelete.cancel')}</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={pending || !canConfirm}
            onClick={(event) => {
              event.preventDefault();
              onConfirm();
            }}
          >
            {confirmLabel ?? t('confirmDelete.confirm')}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
