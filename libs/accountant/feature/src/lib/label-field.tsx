import { TRANSACTION_LABEL_MAX_LENGTH } from '@javel/accountant-utils';
import { Field, FieldLabel } from '@javel/shared-ui/components/field';
import { Input } from '@javel/shared-ui/components/input';
import { useId } from 'react';

export type LabelFieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
};

/** The label of a transaction, or of one side of a transfer. */
export function LabelField({ label, value, onChange }: LabelFieldProps) {
  const id = useId();

  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input
        id={id}
        className="h-10"
        autoComplete="off"
        maxLength={TRANSACTION_LABEL_MAX_LENGTH}
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
        }}
      />
    </Field>
  );
}
