import { useLocale } from '@javel/shared-i18n';
import { Button } from '@javel/shared-ui/components/button';
import { Calendar } from '@javel/shared-ui/components/calendar';
import { Field, FieldDescription, FieldLabel } from '@javel/shared-ui/components/field';
import { Popover, PopoverContent, PopoverTrigger } from '@javel/shared-ui/components/popover';
import { dateOfDay, formatDay, localDay } from '@javel/shared-utils/days';
import { CalendarIcon } from 'lucide-react';
import { useId, useState } from 'react';

/** Years offered before and after the current one. */
const YEARS_BACK = 10;
const YEARS_AHEAD = 2;

export type DateFieldProps = {
  label: string;
  /** A day, e.g. `2026-12-20`. */
  value: string;
  onChange: (day: string) => void;
  hint?: string | undefined;
};

/** A day chosen in a calendar, past or to come. */
export function DateField({ label, value, onChange, hint }: DateFieldProps) {
  const { locale } = useLocale();
  const id = useId();
  const [open, setOpen] = useState(false);
  const day = dateOfDay(value);
  const year = new Date().getFullYear();

  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Popover open={open} onOpenChange={setOpen} modal>
        <PopoverTrigger asChild>
          <Button
            id={id}
            type="button"
            variant="outline"
            className="h-10 justify-between px-2.5 font-normal"
            aria-describedby={hint === undefined ? undefined : `${id}-hint`}
          >
            <span className="first-letter:uppercase">{formatDay(day, locale)}</span>
            <CalendarIcon className="text-muted-foreground" aria-hidden />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-auto overflow-hidden p-0">
          <Calendar
            mode="single"
            required
            captionLayout="dropdown"
            selected={day}
            defaultMonth={day}
            startMonth={new Date(year - YEARS_BACK, 0)}
            endMonth={new Date(year + YEARS_AHEAD, 11)}
            onSelect={(chosen) => {
              onChange(localDay(chosen));
              setOpen(false);
            }}
          />
        </PopoverContent>
      </Popover>
      {hint !== undefined && <FieldDescription id={`${id}-hint`}>{hint}</FieldDescription>}
    </Field>
  );
}
