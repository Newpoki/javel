import { countLines, type ExportMonth, type ExportRefusal } from '@javel/accountant-utils';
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
import { TriangleAlertIcon } from 'lucide-react';

type Conflict = Extract<ExportRefusal, { code: 'MONTHS_ALREADY_EXPORTED' }>['months'];

export type ExportOverwriteDialogProps = {
  /** The months already in the document; the dialog is open while there are some. */
  conflict: Conflict | null;
  /** The months about to be written. */
  months: readonly ExportMonth[];
  pending: boolean;
  onCancel: () => void;
  onConfirm: () => void;
};

/** Asks before replacing months already exported, telling how many transactions each will keep. */
export function ExportOverwriteDialog({
  conflict,
  months,
  pending,
  onCancel,
  onConfirm,
}: ExportOverwriteDialogProps) {
  const { t } = useTranslation('accountant');
  const lines = (conflict ?? []).map(({ month, count }) => {
    const sent = months.find((other) => other.month === month);
    return {
      month,
      title: sent?.title ?? month,
      before: count,
      after: sent === undefined ? 0 : countLines([sent]),
    };
  });

  return (
    <AlertDialog
      open={conflict !== null}
      onOpenChange={(open) => {
        if (!open) {
          onCancel();
        }
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {t('export.overwrite.title', { count: lines.length })}
          </AlertDialogTitle>
          <AlertDialogDescription>{t('export.overwrite.description')}</AlertDialogDescription>
        </AlertDialogHeader>
        <ul className="flex flex-col gap-1 text-sm">
          {lines.map(({ month, title, before, after }) => (
            <li key={month}>
              <span className="font-medium">{title}</span>
              {t('export.overwrite.separator')}
              {t('export.overwrite.counts', { before, after })}
            </li>
          ))}
        </ul>
        {lines.some(({ before, after }) => after < before) && (
          <p className="flex gap-2 rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
            <TriangleAlertIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
            {t('export.overwrite.fewer')}
          </p>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>{t('export.overwrite.cancel')}</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={pending}
            onClick={(event) => {
              event.preventDefault();
              onConfirm();
            }}
          >
            {t('export.overwrite.confirm')}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
