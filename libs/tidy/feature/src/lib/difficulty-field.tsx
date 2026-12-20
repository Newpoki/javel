import { useTranslation } from '@javel/shared-i18n';
import { Slider } from '@javel/shared-ui/components/slider';
import { cn } from '@javel/shared-utils';
import { DEFAULT_DIFFICULTY, DIFFICULTIES, type Difficulty } from '@javel/tidy-utils';

export type DifficultyFieldProps = {
  value: Difficulty;
  onChange: (value: Difficulty) => void;
  /** Written above the slider. */
  label: string;
  /** The task it is about, for screen readers, where several are on the page. */
  taskName?: string;
};

/** How hard a task is: a slider with a stop for each difficulty, whose name is written below. */
export function DifficultyField({ value, onChange, label, taskName }: DifficultyFieldProps) {
  const { t } = useTranslation('tidy');

  return (
    <div className="flex flex-col gap-2 text-sm">
      <span className="leading-snug font-medium" aria-hidden>
        {label}
      </span>
      <Slider
        className="h-6"
        aria-label={taskName === undefined ? label : `${label} – ${taskName}`}
        aria-valuetext={t(`difficulty.${value}`)}
        max={DIFFICULTIES.length - 1}
        value={[DIFFICULTIES.indexOf(value)]}
        onValueChange={([index = 0]) => {
          onChange(DIFFICULTIES[index] ?? DEFAULT_DIFFICULTY);
        }}
      />
      {/* Under the stops: at the left, in the middle and at the right. */}
      <div className="grid grid-cols-3 text-xs" aria-hidden>
        {DIFFICULTIES.map((difficulty) => (
          <span
            key={difficulty}
            className={cn(
              'text-center first:text-left last:text-right',
              difficulty === value ? 'font-medium' : 'text-muted-foreground',
            )}
          >
            {t(`difficulty.${difficulty}`)}
          </span>
        ))}
      </div>
    </div>
  );
}
