import { formatCents, type TransactionKind } from '@javel/accountant-utils';
import { useLocale, useTranslation } from '@javel/shared-i18n';
import { Popover, PopoverContent, PopoverTrigger } from '@javel/shared-ui/components/popover';
import { CircleQuestionMarkIcon } from 'lucide-react';

export type UpcomingHelpProps = {
  kind: TransactionKind;
  /** What a period adds up to, in cents, and how much of it is still to come. */
  total: number;
  upcoming: number;
};

/**
 * Explains, with an example, why a total holds money that has not moved yet. A popover rather than
 * a tooltip, which touch screens cannot open.
 */
export function UpcomingHelp({ kind, total, upcoming }: UpcomingHelpProps) {
  const { t } = useTranslation('accountant');
  const { locale } = useLocale();
  const parts = [
    { label: t(`totals.help.${kind}.moved`), amount: total - upcoming },
    { label: t('totals.help.upcoming'), amount: upcoming },
  ];

  return (
    <Popover>
      <PopoverTrigger
        type="button"
        aria-label={t(`totals.help.${kind}.open`)}
        // Larger to the finger than to the eye.
        className="relative shrink-0 rounded-full outline-none after:absolute after:-inset-3 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <CircleQuestionMarkIcon className="size-4" aria-hidden />
      </PopoverTrigger>
      <PopoverContent
        align="center"
        collisionPadding={16}
        aria-label={t(`totals.help.${kind}.open`)}
        className="flex w-72 flex-col gap-3 text-sm"
      >
        <p>{t(`totals.help.${kind}.description`)}</p>
        <p className="text-muted-foreground">{t(`totals.help.${kind}.example`)}</p>
        <dl className="flex flex-col gap-1 border-t pt-3">
          {parts.map(({ label, amount }) => (
            <div key={label} className="flex justify-between gap-3">
              <dt>{label}</dt>
              <dd className="font-medium tabular-nums">{formatCents(amount, locale)}</dd>
            </div>
          ))}
        </dl>
      </PopoverContent>
    </Popover>
  );
}
