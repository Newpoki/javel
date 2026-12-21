import {
  exportTables,
  type ExportRow,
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
} & Pick<ExportBody, 'kind' | 'labels'>;

/** The sheets an export writes, a month at a time, with the very rows sent to Google. */
export function ExportPreview({ months, kind, labels }: ExportPreviewProps) {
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
        <section aria-label={month.title} className="flex flex-col gap-3">
          <h3 className="text-sm font-medium">{month.title}</h3>
          {exportTables(month, { kind, labels }).map((rows) => {
            const [first] = rows;
            const title = first?.style === 'title' ? first : undefined;
            return (
              <div key={first?.label ?? first?.day} className="overflow-x-auto rounded-lg border">
                <table className="w-full text-sm">
                  {title !== undefined && (
                    <caption className="border-b bg-muted/50 px-3 py-2 text-left font-semibold">
                      {title.label}
                    </caption>
                  )}
                  <tbody>
                    {(title === undefined ? rows : rows.slice(1)).map((row, index) => (
                      // Rows have no identity: they are rebuilt with their month.
                      // oxlint-disable-next-line react/no-array-index-key
                      <PreviewRow key={index} row={row} locale={locale} />
                    ))}
                  </tbody>
                </table>
              </div>
            );
          })}
        </section>
      )}
    </div>
  );
}

function PreviewRow({
  row: { day, label, amount, style },
  locale,
}: {
  row: ExportRow;
  locale: string;
}) {
  return (
    <tr className={cn('border-b last:border-b-0', style !== 'line' && 'font-semibold')}>
      <td
        className={cn(
          'h-8 px-3 tabular-nums',
          typeof day === 'number' ? 'w-12 text-right text-muted-foreground' : 'whitespace-nowrap',
        )}
      >
        {day}
      </td>
      <td className="px-3 break-words">{label}</td>
      <td className="px-3 text-right whitespace-nowrap tabular-nums">
        {amount === null ? null : formatCents(amount, locale)}
      </td>
    </tr>
  );
}
