import { useLocale, useTranslation } from '@javel/shared-i18n';
import { Button } from '@javel/shared-ui/components/button';
import { ConfirmDeleteDialog } from '@javel/shared-ui/components/confirm-delete-dialog';
import { toast } from '@javel/shared-ui/components/sonner';
import { formatDay, localDay } from '@javel/shared-utils/days';
import { useDeleteHistoryEntry, useHistoryDeletion } from '@javel/tidy-data';
import { type HistoryDeletion, type HistoryEntry } from '@javel/tidy-utils';
import { Trash2Icon } from 'lucide-react';
import { useState } from 'react';

import { formatTime } from './format-time.ts';
import { useLocalizedName } from './use-localized-name.ts';

/** Button deleting an entry of the history, once told what it does to its task. */
export function DeleteEntryButton({ entry }: { entry: HistoryEntry }) {
  const { t } = useTranslation('tidy');
  const nameOf = useLocalizedName();
  /** The entry to delete, kept while the dialog closes: another may take its place on the line. */
  const [asked, setAsked] = useState<HistoryEntry>();
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        variant="ghost"
        size="icon-xs"
        className="shrink-0 text-destructive hover:bg-destructive/10 hover:text-destructive dark:hover:bg-destructive/20"
        aria-label={t('history.delete.open', { task: nameOf(entry.taskName) })}
        onClick={() => {
          setAsked(entry);
          setOpen(true);
        }}
      >
        <Trash2Icon aria-hidden />
      </Button>
      {asked !== undefined && (
        <DeleteEntryDialog key={asked.id} entry={asked} open={open} onOpenChange={setOpen} />
      )}
    </>
  );
}

/** Tells what deleting an entry does to its task. */
function useDeletionText(entry: HistoryEntry): (deletion: HistoryDeletion) => string {
  const { t } = useTranslation('tidy');
  const { locale } = useLocale();
  const nameOf = useLocalizedName();
  const names = { task: nameOf(entry.taskName), room: nameOf(entry.roomName) };

  return (deletion) => {
    if (deletion.task === 'GONE') {
      return t('history.delete.gone', names);
    }
    if (deletion.task === 'UNCHANGED') {
      return t('history.delete.unchanged', names);
    }
    const before = new Date(deletion.lastDoneAt);
    const day = formatDay(before, locale);
    // The day alone would not tell them apart.
    const isSameDay = localDay(before) === localDay(new Date(entry.doneAt));
    const date = isSameDay
      ? t('history.delete.dateTime', { day, time: formatTime(before, locale) })
      : day;
    return t('history.delete.reverted', { ...names, date });
  };
}

type DeleteEntryDialogProps = {
  entry: HistoryEntry;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

function DeleteEntryDialog({ entry, open, onOpenChange }: DeleteEntryDialogProps) {
  const { t } = useTranslation('tidy');
  const { data: deletion, isError } = useHistoryDeletion(entry.id, open);
  const describe = useDeletionText(entry);
  const deleteEntry = useDeleteHistoryEntry();

  const confirm = async () => {
    try {
      await deleteEntry.mutateAsync(entry.id);
    } catch {
      toast.error(t('history.delete.failed'));
      return;
    }
    onOpenChange(false);
  };

  return (
    <ConfirmDeleteDialog
      title={t('history.delete.title')}
      description={
        deletion === undefined
          ? t(isError ? 'history.delete.unknown' : 'history.delete.loading')
          : describe(deletion)
      }
      open={open}
      onOpenChange={onOpenChange}
      canConfirm={deletion !== undefined}
      pending={deleteEntry.isPending}
      onConfirm={() => {
        void confirm();
      }}
    />
  );
}
