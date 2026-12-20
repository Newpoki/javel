import { addMonths, dayOfMonth, monthOfDay } from '@javel/accountant-utils';
import { useLocale, useTranslation } from '@javel/shared-i18n';
import { Field, FieldDescription, FieldLabel } from '@javel/shared-ui/components/field';
import { Input } from '@javel/shared-ui/components/input';
import { Switch } from '@javel/shared-ui/components/switch';
import { useId } from 'react';

/** Whether a new transaction repeats every month, and for how many months as typed. */
export type Repeat = { repeats: boolean; months: string };

export const NO_REPEAT: Repeat = { repeats: false, months: '' };

/** The most months that a recurrence may be given: fifty years. */
const MONTHS_MAX = 600;

/**
 * The last month of a recurrence starting on `firstDate`: null without an end, undefined when the
 * number of months typed is not one.
 */
export function lastMonthOf(firstDate: string, months: string): string | null | undefined {
  if (months.trim() === '') {
    return null;
  }
  const count = Number(months);
  return Number.isInteger(count) && count >= 1 && count <= MONTHS_MAX
    ? addMonths(monthOfDay(firstDate), count - 1)
    : undefined;
}

/** A month in a sentence, e.g. "novembre 2026". */
export function monthName(month: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${month}-01T00:00:00Z`));
}

export type RepeatFieldProps = {
  value: Repeat;
  onChange: (value: Repeat) => void;
  /** The day of the first transaction: its day of the month is that of the others. */
  firstDate: string;
};

/** Makes a new transaction, or transfer, come back on the same day of every month. */
export function RepeatField({ value, onChange, firstDate }: RepeatFieldProps) {
  const { t } = useTranslation('accountant');
  const { locale } = useLocale();
  const switchId = useId();
  const monthsId = useId();
  const day = dayOfMonth(firstDate);
  const lastMonth = lastMonthOf(firstDate, value.months);

  return (
    <div className="flex flex-col gap-3 rounded-lg border p-3">
      <div className="flex items-center gap-3">
        <Switch
          id={switchId}
          checked={value.repeats}
          onCheckedChange={(repeats) => {
            onChange({ ...value, repeats });
          }}
        />
        <label htmlFor={switchId} className="flex-1 text-sm font-medium">
          {t('repeat.label')}
        </label>
      </div>
      {value.repeats && (
        <>
          <p className="text-sm text-muted-foreground">
            {t(day > 28 ? 'repeat.everyLastDays' : 'repeat.every', {
              day,
              month: monthName(monthOfDay(firstDate), locale),
            })}
          </p>
          <Field>
            <FieldLabel htmlFor={monthsId}>{t('repeat.months')}</FieldLabel>
            <Input
              id={monthsId}
              className="h-10 tabular-nums"
              inputMode="numeric"
              autoComplete="off"
              placeholder={t('repeat.monthsPlaceholder')}
              value={value.months}
              aria-invalid={lastMonth === undefined}
              aria-describedby={`${monthsId}-hint`}
              onChange={(event) => {
                onChange({ ...value, months: event.target.value.replaceAll(/\D/gu, '') });
              }}
            />
            <FieldDescription id={`${monthsId}-hint`}>
              {lastMonth === undefined
                ? t('repeat.monthsInvalid', { max: MONTHS_MAX })
                : lastMonth === null
                  ? t('repeat.noEnd')
                  : t('repeat.until', { month: monthName(lastMonth, locale) })}
            </FieldDescription>
          </Field>
        </>
      )}
    </div>
  );
}
