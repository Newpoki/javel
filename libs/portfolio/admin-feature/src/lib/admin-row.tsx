import { useTranslation } from '@javel/shared-i18n';
import { Link } from '@javel/shared-router';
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
import { Button } from '@javel/shared-ui/components/button';
import { toast } from '@javel/shared-ui/components/sonner';
import { PencilIcon, Trash2Icon } from 'lucide-react';
import { useState, type ReactNode } from 'react';

import { useAdminPath } from './use-admin-path.ts';

export type AdminRowProps = {
  /** What the row is about, named by its buttons. */
  name: string;
  editPath: `/admin${string}`;
  /** Deletes it; called once confirmed. */
  onDelete: () => Promise<unknown>;
  children: ReactNode;
};

/** A row of a list of the admin panel, with its edit and delete buttons. */
export function AdminRow({ name, editPath, onDelete, children }: AdminRowProps) {
  const { t } = useTranslation('portfolioAdmin');
  const adminPath = useAdminPath();
  const [isConfirming, setIsConfirming] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const confirm = async () => {
    setIsDeleting(true);
    try {
      await onDelete();
      toast.success(t('delete.deleted'));
      setIsConfirming(false);
    } catch {
      toast.error(t('delete.failed'));
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <li className="flex items-center gap-4 py-3">
      <div className="flex min-w-0 flex-1 items-center gap-4">{children}</div>
      <Button variant="ghost" size="icon" asChild>
        <Link to={adminPath(editPath)} aria-label={t('actions.edit', { name })}>
          <PencilIcon aria-hidden />
        </Link>
      </Button>
      <Button
        variant="ghost"
        size="icon"
        aria-label={t('actions.delete', { name })}
        onClick={() => {
          setIsConfirming(true);
        }}
      >
        <Trash2Icon aria-hidden />
      </Button>
      <AlertDialog open={isConfirming} onOpenChange={setIsConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('delete.title', { name })}</AlertDialogTitle>
            <AlertDialogDescription>{t('delete.description')}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>{t('delete.cancel')}</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={isDeleting}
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
    </li>
  );
}
