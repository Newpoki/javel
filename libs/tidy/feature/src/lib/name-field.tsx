import { useTranslation } from '@javel/shared-i18n';
import { Field, FieldError, FieldLabel } from '@javel/shared-ui/components/field';
import { Input } from '@javel/shared-ui/components/input';
import { TIDY_NAME_MAX_LENGTH, tidyNameSchema } from '@javel/tidy-utils';
import { useId, useState } from 'react';

export type NameFieldProps = {
  label: string;
  value: string;
  onChange: (name: string) => void;
  /** Stops the typing there. */
  maxLength?: number;
};

/** The name of a room or of a task; what is wrong with it shows once the user touched it. */
export function NameField({ label, value, onChange, maxLength }: NameFieldProps) {
  const { t } = useTranslation('tidy');
  const id = useId();
  const [touched, setTouched] = useState(false);
  const invalid = touched && !tidyNameSchema.safeParse(value).success;

  return (
    <Field data-invalid={invalid}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input
        id={id}
        className="h-10"
        autoComplete="off"
        maxLength={maxLength}
        value={value}
        aria-invalid={invalid}
        aria-describedby={invalid ? `${id}-error` : undefined}
        onBlur={() => {
          setTouched(value !== '');
        }}
        onChange={(event) => {
          setTouched(true);
          onChange(event.target.value);
        }}
      />
      {invalid && (
        <FieldError id={`${id}-error`}>
          {value.trim() === ''
            ? t('name.required')
            : t('name.tooLong', { max: TIDY_NAME_MAX_LENGTH })}
        </FieldError>
      )}
    </Field>
  );
}
