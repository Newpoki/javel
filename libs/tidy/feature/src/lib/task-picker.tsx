import { useTranslation } from '@javel/shared-i18n';
import { Switch } from '@javel/shared-ui/components/switch';
import { cn } from '@javel/shared-utils';
import type { AddTasksBody, TaskPreset } from '@javel/tidy-utils';
import { useId } from 'react';

import {
  draftFrequency,
  FrequencyFields,
  readFrequency,
  type FrequencyDraft,
} from './frequency-fields.tsx';
import { useLocalizedName } from './use-localized-name.ts';

/** The tasks chosen, with the frequency of each; the others keep theirs out of it. */
export type TaskSelection = Readonly<Record<string, FrequencyDraft>>;

/** The tasks chosen as the API takes them; null while a frequency is not valid. */
export function readSelection(selection: TaskSelection): AddTasksBody['tasks'] | null {
  const tasks = Object.entries(selection).flatMap(([presetId, draft]) => {
    const frequency = readFrequency(draft);
    return frequency === null ? [] : { presetId, frequency };
  });
  return tasks.length === Object.keys(selection).length ? tasks : null;
}

export type TaskPickerProps = {
  presets: readonly TaskPreset[];
  selection: TaskSelection;
  onChange: (selection: TaskSelection) => void;
};

/**
 * Tasks to switch on, each opening on its frequency. Switching one off forgets what was typed:
 * it starts again from its suggested frequency.
 */
export function TaskPicker({ presets, selection, onChange }: TaskPickerProps) {
  return (
    <ul className="flex flex-col gap-2">
      {presets.map((preset) => (
        <TaskOption
          key={preset.id}
          preset={preset}
          frequency={selection[preset.id]}
          onChange={(frequency) => {
            const { [preset.id]: _removed, ...others } = selection;
            onChange(frequency === undefined ? others : { ...others, [preset.id]: frequency });
          }}
        />
      ))}
    </ul>
  );
}

type TaskOptionProps = {
  preset: TaskPreset;
  /** Undefined while the task is not chosen. */
  frequency: FrequencyDraft | undefined;
  onChange: (frequency: FrequencyDraft | undefined) => void;
};

function TaskOption({ preset, frequency, onChange }: TaskOptionProps) {
  const { t } = useTranslation('tidy');
  const nameOf = useLocalizedName();
  const id = useId();
  const isChosen = frequency !== undefined;

  return (
    <li
      className={cn(
        'rounded-xl bg-card text-card-foreground ring-1 ring-foreground/10 transition-shadow',
        isChosen && 'ring-foreground/30',
      )}
    >
      <label htmlFor={id} className="flex cursor-pointer items-center gap-3 p-4 select-none">
        <Switch
          id={id}
          checked={isChosen}
          onCheckedChange={(checked) => {
            onChange(checked ? draftFrequency(preset.frequency) : undefined);
          }}
        />
        <span className="min-w-0 flex-1 font-medium">{nameOf(preset.name)}</span>
      </label>
      {isChosen && (
        <div className="animate-in px-4 pb-4 fade-in-0 slide-in-from-top-1">
          <FrequencyFields
            value={frequency}
            onChange={onChange}
            label={`${t('frequency.label')} – ${nameOf(preset.name)}`}
          />
        </div>
      )}
    </li>
  );
}
