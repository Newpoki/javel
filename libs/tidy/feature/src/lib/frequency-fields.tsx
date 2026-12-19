import { useTranslation } from '@javel/shared-i18n';
import { Input } from '@javel/shared-ui/components/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@javel/shared-ui/components/select';
import {
  FREQUENCY_MAX,
  FREQUENCY_UNITS,
  frequencySchema,
  frequencyUnitSchema,
  type Frequency,
  type FrequencyUnit,
} from '@javel/tidy-utils';
import { useId } from 'react';

/** A frequency being typed, whose number may be missing. */
export type FrequencyDraft = { every: string; unit: FrequencyUnit };

export const draftFrequency = ({ every, unit }: Frequency): FrequencyDraft => ({
  every: String(every),
  unit,
});

/** The frequency typed; null while it is not a valid one. */
export function readFrequency({ every, unit }: FrequencyDraft): Frequency | null {
  return frequencySchema.safeParse({ every: Number(every), unit }).data ?? null;
}

export type FrequencyFieldsProps = {
  value: FrequencyDraft;
  onChange: (value: FrequencyDraft) => void;
  /** What the frequency is about, for screen readers. */
  label: string;
};

/** "Every [number] [unit]", on one line. */
export function FrequencyFields({ value, onChange, label }: FrequencyFieldsProps) {
  const { t } = useTranslation('tidy');
  const errorId = useId();
  const invalid = readFrequency(value) === null;

  return (
    <div role="group" aria-label={label} className="flex flex-col gap-2 text-sm">
      <div className="flex items-center gap-2">
        <span className="shrink-0">{t(`frequency.every.${value.unit}`)}</span>
        <Input
          inputMode="numeric"
          autoComplete="off"
          className="h-10 w-16 text-center"
          aria-label={t('frequency.number')}
          aria-invalid={invalid}
          aria-describedby={invalid ? errorId : undefined}
          value={value.every}
          onChange={(event) => {
            const digits = event.target.value.replaceAll(/\D/gu, '');
            onChange({ ...value, every: digits.slice(0, String(FREQUENCY_MAX).length) });
          }}
        />
        <Select
          value={value.unit}
          onValueChange={(unit) => {
            onChange({ ...value, unit: frequencyUnitSchema.parse(unit) });
          }}
        >
          <SelectTrigger
            aria-label={t('frequency.unit')}
            className="min-w-0 flex-1 data-[size=default]:h-10"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent position="popper">
            {FREQUENCY_UNITS.map((unit) => (
              <SelectItem key={unit} value={unit} className="min-h-9">
                {t(`frequency.units.${unit}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {invalid && (
        <p id={errorId} className="text-destructive">
          {t('frequency.invalid', { max: FREQUENCY_MAX })}
        </p>
      )}
    </div>
  );
}
