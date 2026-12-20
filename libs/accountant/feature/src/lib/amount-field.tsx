import { AMOUNT_DIGITS, toCents, toEuros } from '@javel/accountant-utils';
import { useLocale } from '@javel/shared-i18n';
import { Field, FieldDescription, FieldLabel } from '@javel/shared-ui/components/field';
import { Input } from '@javel/shared-ui/components/input';
import { formatDecimal, parseDecimal, sanitizeDecimal } from '@javel/shared-utils/decimal';
import { useId } from 'react';

const CURRENCY_SYMBOL = '€';

/** The text of a field for a number of cents, e.g. "75,56"; empty for null. */
export function amountText(cents: number | null, locale: string): string {
  return formatDecimal(cents === null ? null : toEuros(cents), locale);
}

/** The number of cents typed in a field; null when there is none. */
export function readAmount(text: string): number | null {
  const euros = parseDecimal(text);
  return euros === null ? null : toCents(euros);
}

export type AmountFieldProps = {
  label: string;
  /** As typed: see {@link amountText} and {@link readAmount}. */
  value: string;
  onChange: (text: string) => void;
  /** Accepts negative amounts. */
  signed?: boolean;
  hint?: string;
};

/** An amount in euros. */
export function AmountField({ label, value, onChange, signed = false, hint }: AmountFieldProps) {
  const { locale } = useLocale();
  const id = useId();

  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <div className="relative">
        <Input
          id={id}
          className="h-10 pr-8 tabular-nums"
          autoComplete="off"
          // The decimal keypad of phones has no minus sign.
          inputMode={signed ? 'text' : 'decimal'}
          placeholder={amountText(0, locale)}
          value={value}
          aria-describedby={hint === undefined ? undefined : `${id}-hint`}
          onChange={(event) => {
            onChange(sanitizeDecimal(event.target.value, { ...AMOUNT_DIGITS, signed }));
          }}
        />
        <span
          className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-muted-foreground"
          aria-hidden
        >
          {CURRENCY_SYMBOL}
        </span>
      </div>
      {hint !== undefined && <FieldDescription id={`${id}-hint`}>{hint}</FieldDescription>}
    </Field>
  );
}
