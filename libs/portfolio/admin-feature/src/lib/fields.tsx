import { useTranslation } from '@javel/shared-i18n';
import { Field, FieldDescription, FieldError, FieldLabel } from '@javel/shared-ui/components/field';
import { Input } from '@javel/shared-ui/components/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@javel/shared-ui/components/select';
import { Switch } from '@javel/shared-ui/components/switch';
import { Textarea } from '@javel/shared-ui/components/textarea';
import type { ReactNode } from 'react';

import { useFieldContext } from './form-context.ts';

/** Attributes tying a control to its label, hint and error. */
export type ControlProps = {
  id: string;
  'aria-invalid': boolean;
  'aria-describedby': string | undefined;
};

export type FieldShellProps = {
  label: string;
  hint?: string | undefined;
  /** What is wrong with the value, if it is not missing. */
  error?: string | undefined;
  /** Whether nothing was entered yet. */
  isEmpty?: boolean;
  children: (control: ControlProps) => ReactNode;
};

/** The label, hint and error around the control of a field. */
export function FieldShell({ label, hint, error, isEmpty = false, children }: FieldShellProps) {
  const { t } = useTranslation('portfolioAdmin');
  const field = useFieldContext();
  const { isBlurred, isValid } = field.state.meta;
  // Nothing is wrong yet with a field the user did not reach.
  const isInvalid = !isValid && (isBlurred || field.form.state.submissionAttempts > 0);
  const hintId = `${field.name}-hint`;
  const errorId = `${field.name}-error`;
  const describedBy = [hint === undefined ? [] : hintId, isInvalid ? errorId : []].flat();

  return (
    <Field data-invalid={isInvalid}>
      <FieldLabel htmlFor={field.name}>{label}</FieldLabel>
      {children({
        id: field.name,
        'aria-invalid': isInvalid,
        'aria-describedby': describedBy.length === 0 ? undefined : describedBy.join(' '),
      })}
      {hint !== undefined && <FieldDescription id={hintId}>{hint}</FieldDescription>}
      {isInvalid && (
        <FieldError id={errorId}>
          {isEmpty ? t('form.errors.required') : (error ?? t('form.errors.tooLong'))}
        </FieldError>
      )}
    </Field>
  );
}

export type TextFieldProps = {
  label: string;
  hint?: string;
  error?: string;
  type?: 'text' | 'url' | 'date';
  /** For texts longer than a line. */
  multiline?: boolean;
  /** Earliest day of a date. */
  min?: string;
};

/** A text, an address or a day. */
export function TextField({
  label,
  hint,
  error,
  type = 'text',
  multiline = false,
  min,
}: TextFieldProps) {
  const field = useFieldContext<string | null>();
  const value = field.state.value ?? '';

  return (
    <FieldShell label={label} hint={hint} error={error} isEmpty={value.trim() === ''}>
      {(control) => {
        const props = {
          ...control,
          name: field.name,
          value,
          onBlur: field.handleBlur,
          onChange: (event: { target: { value: string } }) => {
            field.handleChange(event.target.value);
          },
        };
        return multiline ? (
          <Textarea {...props} />
        ) : (
          <Input {...props} type={type} min={min} autoComplete="off" />
        );
      }}
    </FieldShell>
  );
}

export type SelectFieldProps = {
  label: string;
  options: readonly { value: string; label: string }[];
};

/** A choice among a few values. */
export function SelectField({ label, options }: SelectFieldProps) {
  const field = useFieldContext<string>();

  return (
    <FieldShell label={label}>
      {(control) => (
        <Select value={field.state.value} onValueChange={field.handleChange}>
          <SelectTrigger {...control} onBlur={field.handleBlur}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {options.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    </FieldShell>
  );
}

/** A yes or no question. */
export function SwitchField({ label }: { label: string }) {
  const field = useFieldContext<boolean>();

  return (
    <Field orientation="horizontal">
      <Switch id={field.name} checked={field.state.value} onCheckedChange={field.handleChange} />
      <FieldLabel htmlFor={field.name}>{label}</FieldLabel>
    </Field>
  );
}
