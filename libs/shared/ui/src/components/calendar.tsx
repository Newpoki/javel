import { useLocale, type Locale } from '@javel/shared-i18n';
import { cn } from 'cn';
import { ChevronDownIcon, ChevronLeftIcon, ChevronRightIcon } from 'lucide-react';
import type { ComponentProps } from 'react';
import { DayPicker, getDefaultClassNames, type ChevronProps } from 'react-day-picker';
import { enGB, fr, type DayPickerLocale } from 'react-day-picker/locale';

import { buttonVariants } from './button.tsx';

const LOCALES: Record<Locale, DayPickerLocale> = { fr, en: enGB };

function CalendarChevron({ orientation, className }: ChevronProps) {
  const Icon =
    orientation === 'left'
      ? ChevronLeftIcon
      : orientation === 'right'
        ? ChevronRightIcon
        : ChevronDownIcon;
  return <Icon className={cn('size-4', className)} aria-hidden />;
}

/**
 * Calendar in the language of the application, weeks starting on Monday. With
 * `captionLayout="dropdown"`, the month and the year are lists to choose from.
 */
export function Calendar({
  className,
  classNames,
  showOutsideDays = true,
  ...props
}: ComponentProps<typeof DayPicker>) {
  const { locale } = useLocale();
  const defaults = getDefaultClassNames();
  const navButton = cn(
    buttonVariants({ variant: 'ghost', size: 'icon' }),
    'z-10 aria-disabled:opacity-50',
  );

  return (
    <DayPicker
      locale={LOCALES[locale]}
      showOutsideDays={showOutsideDays}
      className={cn('w-fit p-3 [--cell-size:--spacing(9)]', className)}
      classNames={{
        months: cn('relative flex flex-col gap-4', defaults.months),
        month: cn('flex w-full flex-col gap-3', defaults.month),
        nav: cn('absolute inset-x-0 top-0 flex w-full items-center justify-between', defaults.nav),
        button_previous: cn(navButton, defaults.button_previous),
        button_next: cn(navButton, defaults.button_next),
        month_caption: cn(
          'flex h-8 w-full items-center justify-center px-8',
          defaults.month_caption,
        ),
        dropdowns: cn(
          'flex h-8 w-full items-center justify-center gap-1.5 text-sm font-medium',
          defaults.dropdowns,
        ),
        // The list is the browser's own, laid invisible over the text.
        dropdown_root: cn(
          'relative rounded-md border border-input has-focus:border-ring has-focus:ring-3 has-focus:ring-ring/50',
          defaults.dropdown_root,
        ),
        dropdown: cn(
          'absolute inset-0 cursor-pointer bg-popover text-base opacity-0',
          defaults.dropdown,
        ),
        caption_label: cn(
          'flex h-8 items-center gap-1 pr-1 pl-2 text-sm font-medium select-none',
          defaults.caption_label,
        ),
        month_grid: 'w-full border-collapse',
        weekdays: cn('flex', defaults.weekdays),
        weekday: cn(
          'w-(--cell-size) flex-1 text-xs font-normal text-muted-foreground select-none',
          defaults.weekday,
        ),
        week: cn('mt-1 flex w-full', defaults.week),
        day: cn('size-(--cell-size) flex-1 p-0 text-center select-none', defaults.day),
        day_button: cn(
          buttonVariants({ variant: 'ghost' }),
          'size-(--cell-size) p-0 font-normal in-data-[selected=true]:bg-primary in-data-[selected=true]:text-primary-foreground in-data-[today=true]:ring-1 in-data-[today=true]:ring-border',
          defaults.day_button,
        ),
        // The days between both ends of a range join them with a band.
        range_start: cn('rounded-l-lg bg-accent', defaults.range_start),
        range_middle: cn(
          'bg-accent *:bg-transparent! *:text-accent-foreground!',
          defaults.range_middle,
        ),
        range_end: cn('rounded-r-lg bg-accent', defaults.range_end),
        outside: cn('text-muted-foreground', defaults.outside),
        disabled: cn('text-muted-foreground opacity-40', defaults.disabled),
        hidden: cn('invisible', defaults.hidden),
        ...classNames,
      }}
      components={{ Chevron: CalendarChevron }}
      {...props}
    />
  );
}
