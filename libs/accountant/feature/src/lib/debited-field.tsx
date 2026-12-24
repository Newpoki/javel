import { Switch } from '@javel/shared-ui/components/switch';
import { useId, useState } from 'react';

export type DebitedFieldProps = {
  label: string;
  /** When the bank debited the transaction, or credited it; null as long as it did not. */
  value: string | null;
  onChange: (debitedAt: string | null) => void;
  hint?: string | undefined;
};

/** Tells that the bank debited a transaction, or credited it, and since when: now. */
export function DebitedField({ label, value, onChange, hint }: DebitedFieldProps) {
  const id = useId();
  // Turned off then on again, the switch gives back the moment it started with.
  const [initial] = useState(value);

  return (
    <div className="flex flex-col gap-2 rounded-lg border p-3">
      <div className="flex items-center gap-3">
        <Switch
          id={id}
          checked={value !== null}
          aria-describedby={hint === undefined ? undefined : `${id}-hint`}
          onCheckedChange={(debited) => {
            onChange(debited ? (initial ?? new Date().toISOString()) : null);
          }}
        />
        <label htmlFor={id} className="flex-1 text-sm font-medium">
          {label}
        </label>
      </div>
      {hint !== undefined && (
        <p id={`${id}-hint`} className="text-sm text-muted-foreground">
          {hint}
        </p>
      )}
    </div>
  );
}
