import {
  exportRows,
  formatCents,
  type ExportBody,
  type ExportMonth,
} from '@javel/accountant-utils';
import { useLocale, useTranslation } from '@javel/shared-i18n';
import { Button } from '@javel/shared-ui/components/button';
import { cn } from '@javel/shared-utils';
import { useState } from 'react';

export type ExportPreviewProps = {
  months: readonly ExportMonth[];
  labels: ExportBody['labels'];
};

/** The sheets an export writes, a month at a time, with the very rows sent to Google. */
export function ExportPreview({ months, labels }: ExportPreviewProps) {
  const { t } = useTranslation('accountant');
  const { locale } = useLocale();
  const [chosen, setChosen] = useState(months[0]?.month);
  const month = months.find((other) => other.month === chosen) ?? months[0];

  return (
    <div className="flex flex-col gap-3">
      {months.length > 1 && (
        <div role="group" aria-label={t('export.sheets')} className="flex flex-wrap gap-1.5">
          {months.map(({ month: key, title }) => (
            <Button
              key={key}
              type="button"
              size="sm"
              variant={key === month?.month ? 'secondary' : 'ghost'}
              aria-pressed={key === month?.month}
              onClick={() => {
                setChosen(key);
              }}
            >
              {title}
            </Button>
          ))}
        </div>
      )}
      {month !== undefined && (
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-sm">
            <caption className="border-b bg-muted/50 px-3 py-2 text-left font-medium">
              {month.title}
            </caption>
            <tbody>
              {exportRows(month, labels).map(({ day, label, amount, isTotal }, index) => (
                <tr
                  // Rows have no identity: they are rebuilt with their month.
                  // oxlint-disable-next-line react/no-array-index-key
                  key={index}
                  className={cn('border-b last:border-b-0', isTotal && 'font-semibold')}
                >
                  <td className="h-8 w-12 px-3 text-right tabular-nums text-muted-foreground">
                    {day}
                  </td>
                  <td className="px-3 break-words">{label}</td>
                  <td className="px-3 text-right whitespace-nowrap tabular-nums">
                    {amount === null ? null : formatCents(amount, locale)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
