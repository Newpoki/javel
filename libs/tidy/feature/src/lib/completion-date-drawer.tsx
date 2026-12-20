import { useLocale, useTranslation } from '@javel/shared-i18n';
import { Button } from '@javel/shared-ui/components/button';
import { Calendar } from '@javel/shared-ui/components/calendar';
import { Field, FieldLabel } from '@javel/shared-ui/components/field';
import { Popover, PopoverContent, PopoverTrigger } from '@javel/shared-ui/components/popover';
import { Sheet, SheetForm } from '@javel/shared-ui/components/sheet';
import { cn } from '@javel/shared-utils';
import { formatDay, formatShortDay, localDay } from '@javel/shared-utils/days';
import { type TidyTask } from '@javel/tidy-utils';
import { CalendarIcon } from 'lucide-react';
import { useId, useState } from 'react';

import { useLocalizedName } from './use-localized-name.ts';

const PRESETS = ['today', 'yesterday', 'twoDaysAgo'] as const;
/** Years offered before the current one. */
const YEARS_BACK = 10;

/** The same time as now, some days ago. */
function daysAgo(days: number): Date {
  const day = new Date();
  day.setDate(day.getDate() - days);
  return day;
}

/** A day of the calendar at the current time, so that it never is in the future. */
function atCurrentTime(day: Date): Date {
  const now = new Date();
  const moment = new Date(day);
  moment.setHours(now.getHours(), now.getMinutes(), now.getSeconds());
  return moment;
}

export type CompletionDateDrawerProps = {
  task: TidyTask;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Called with when the task was done. */
  onSelect: (doneAt: Date) => void;
};

/** Asks when a task was last done: one of the latest days, or any other. */
export function CompletionDateDrawer({
  task,
  open,
  onOpenChange,
  onSelect,
}: CompletionDateDrawerProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <DateForm task={task} onSelect={onSelect} />
    </Sheet>
  );
}

function DateForm({ task, onSelect }: Pick<CompletionDateDrawerProps, 'task' | 'onSelect'>) {
  const { t } = useTranslation('tidy');
  const { locale } = useLocale();
  const name = useLocalizedName()(task.name);
  const [day, setDay] = useState(() => new Date());
  const [choosing, setChoosing] = useState(false);
  const dateId = useId();
  const today = new Date();

  return (
    <SheetForm
      title={t('date.title', { name })}
      description={t('date.description')}
      onSubmit={() => {
        onSelect(atCurrentTime(day));
      }}
      footer={
        <Button type="submit" size="lg" className="h-11 w-full text-base">
          {t('date.select')}
        </Button>
      }
    >
      <div className="grid grid-cols-3 gap-2">
        {PRESETS.map((preset, days) => {
          const date = daysAgo(days);
          const isChosen = localDay(date) === localDay(day);
          return (
            <Button
              key={preset}
              type="button"
              variant="outline"
              aria-pressed={isChosen}
              className={cn(
                'h-auto flex-col gap-0.5 py-3',
                isChosen &&
                  'grain border-transparent bg-pastel-yellow text-pastel-foreground hover:bg-pastel-yellow hover:text-pastel-foreground dark:bg-pastel-yellow dark:hover:bg-pastel-yellow',
              )}
              onClick={() => {
                setDay(date);
              }}
            >
              {t(`date.${preset}`)}
              <span className="text-xs font-normal opacity-80">{formatShortDay(date, locale)}</span>
            </Button>
          );
        })}
      </div>

      <Field>
        <FieldLabel htmlFor={dateId}>{t('date.other')}</FieldLabel>
        <Popover open={choosing} onOpenChange={setChoosing} modal>
          <PopoverTrigger asChild>
            <Button
              id={dateId}
              type="button"
              variant="outline"
              className="h-10 justify-between px-2.5 font-normal"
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
              startMonth={new Date(today.getFullYear() - YEARS_BACK, 0)}
              endMonth={today}
              disabled={{ after: today }}
              onSelect={(chosen) => {
                setDay(chosen);
                setChoosing(false);
              }}
            />
          </PopoverContent>
        </Popover>
      </Field>
    </SheetForm>
  );
}
