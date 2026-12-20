import { useLocale } from '@javel/shared-i18n';
import { dateOfDay, localDay } from '@javel/shared-utils/days';
import { cn } from 'cn';
import { CalendarIcon } from 'lucide-react';
import { useState } from 'react';

import { Button } from './button.tsx';
import { Calendar } from './calendar.tsx';
import { Popover, PopoverContent, PopoverTrigger } from './popover.tsx';

/** Days from one to another, both included, e.g. `2026-12-01` to `2026-12-31`. */
export type DayRange = { from: string; to: string };

export type DateRangePickerProps = {
  /** Says what the range is for; its days follow. */
  label: string;
  value: DayRange;
  onChange: (range: DayRange) => void;
  /** Ranges to choose in one click, shown below the field. */
  presets?: readonly { key: string; label: string; range: DayRange }[];
  /** Years offered before and after the current one. */
  yearsBack?: number;
  yearsAhead?: number;
  className?: string;
};

function formatRange({ from, to }: DayRange, locale: string): string {
  return new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : locale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).formatRange(dateOfDay(from), dateOfDay(to));
}

/** Field choosing a range of days: its first one, then its last one, in a calendar. */
export function DateRangePicker({
  label,
  value,
  onChange,
  presets = [],
  yearsBack = 10,
  yearsAhead = 2,
  className,
}: DateRangePickerProps) {
  const { locale } = useLocale();
  const [open, setOpen] = useState(false);
  /** The first day chosen, while waiting for the last one. */
  const [start, setStart] = useState<Date>();
  const text = formatRange(value, locale);
  const year = new Date().getFullYear();

  const choose = (day: Date) => {
    if (start === undefined) {
      setStart(day);
      return;
    }
    const [from, to] = start <= day ? [start, day] : [day, start];
    setOpen(false);
    onChange({ from: localDay(from), to: localDay(to) });
  };

  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <Popover
        open={open}
        onOpenChange={(opened) => {
          setStart(undefined);
          setOpen(opened);
        }}
      >
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            aria-label={`${label} ${text}`}
            className="h-10 justify-start gap-2 px-2.5 font-normal sm:w-fit"
          >
            <CalendarIcon className="text-muted-foreground" aria-hidden />
            {text}
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-auto overflow-hidden p-0">
          <Calendar
            mode="range"
            captionLayout="dropdown"
            selected={
              start === undefined
                ? { from: dateOfDay(value.from), to: dateOfDay(value.to) }
                : { from: start, to: start }
            }
            defaultMonth={dateOfDay(value.from)}
            startMonth={new Date(year - yearsBack, 0)}
            endMonth={new Date(year + yearsAhead, 11)}
            // The range given is ignored: the first day clicked always starts a new one.
            onSelect={(_range, day) => {
              choose(day);
            }}
          />
        </PopoverContent>
      </Popover>

      {presets.length > 0 && (
        <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
          {presets.map(({ key, label: presetLabel, range }) => {
            const isChosen = range.from === value.from && range.to === value.to;
            return (
              <Button
                key={key}
                type="button"
                size="sm"
                variant={isChosen ? 'secondary' : 'ghost'}
                aria-pressed={isChosen}
                onClick={() => {
                  onChange(range);
                }}
              >
                {presetLabel}
              </Button>
            );
          })}
        </div>
      )}
    </div>
  );
}
