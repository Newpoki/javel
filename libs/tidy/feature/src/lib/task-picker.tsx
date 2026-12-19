import { useTranslation } from '@javel/shared-i18n';
import type { AddTasksBody, TaskPreset } from '@javel/tidy-utils';

import { CustomTaskOption, readCustomTask, type CustomTaskDraft } from './custom-task-option.tsx';
import {
  draftFrequency,
  FrequencyFields,
  readFrequency,
  type FrequencyDraft,
} from './frequency-fields.tsx';
import { OptionCard } from './option-card.tsx';
import { useLocalizedName } from './use-localized-name.ts';

/** A task the user named, offered among the others from then on. */
type AddedTask = {
  key: string;
  name: string;
  /** The frequency it was added with, which it starts again from once switched off. */
  suggested: FrequencyDraft;
  /** Undefined while the task is not chosen. */
  frequency: FrequencyDraft | undefined;
};

/** The tasks chosen, with the frequency of each; the others keep theirs out of it. */
export type TaskSelection = {
  presets: Readonly<Record<string, FrequencyDraft>>;
  added: readonly AddedTask[];
  /** The task being named; undefined while its card is closed. */
  draft: CustomTaskDraft | undefined;
};

export const EMPTY_SELECTION: TaskSelection = { presets: {}, added: [], draft: undefined };

/**
 * The tasks chosen as the API takes them, the one being named included; null while a name or a
 * frequency is not valid.
 */
export function readSelection({
  presets,
  added,
  draft,
}: TaskSelection): AddTasksBody['tasks'] | null {
  const tasks = [
    ...Object.entries(presets).map(([presetId, typed]) => {
      const frequency = readFrequency(typed);
      return frequency === null ? null : { presetId, frequency };
    }),
    ...added.flatMap(({ name, frequency }) =>
      frequency === undefined ? [] : [readCustomTask({ name, frequency })],
    ),
    ...(draft === undefined ? [] : [readCustomTask(draft)]),
  ];
  const valid = tasks.filter((task) => task !== null);
  return valid.length === tasks.length ? valid : null;
}

export type TaskPickerProps = {
  presets: readonly TaskPreset[];
  selection: TaskSelection;
  onChange: (selection: TaskSelection) => void;
};

/**
 * Tasks to switch on, each opening on its frequency. Switching one off forgets what was typed:
 * it starts again from its suggested frequency. The first card names a task of one's own, which
 * then joins the others.
 */
export function TaskPicker({ presets, selection, onChange }: TaskPickerProps) {
  const nameOf = useLocalizedName();

  return (
    <ul className="flex flex-col gap-2">
      <CustomTaskOption
        draft={selection.draft}
        onChange={(draft) => {
          onChange({ ...selection, draft });
        }}
        onAdd={({ name, frequency }) => {
          const task = {
            key: `added-${String(selection.added.length)}`,
            name: name.trim(),
            suggested: frequency,
            frequency,
          };
          onChange({ ...selection, added: [...selection.added, task], draft: undefined });
        }}
      />
      {selection.added.map((task) => (
        <TaskOption
          key={task.key}
          name={task.name}
          suggested={task.suggested}
          frequency={task.frequency}
          onChange={(frequency) => {
            onChange({
              ...selection,
              added: selection.added.map((other) =>
                other.key === task.key ? { ...other, frequency } : other,
              ),
            });
          }}
        />
      ))}
      {presets.map((preset) => (
        <TaskOption
          key={preset.id}
          name={nameOf(preset.name)}
          suggested={draftFrequency(preset.frequency)}
          frequency={selection.presets[preset.id]}
          onChange={(frequency) => {
            const { [preset.id]: _removed, ...others } = selection.presets;
            onChange({
              ...selection,
              presets: frequency === undefined ? others : { ...others, [preset.id]: frequency },
            });
          }}
        />
      ))}
    </ul>
  );
}

type TaskOptionProps = {
  name: string;
  suggested: FrequencyDraft;
  /** Undefined while the task is not chosen. */
  frequency: FrequencyDraft | undefined;
  onChange: (frequency: FrequencyDraft | undefined) => void;
};

function TaskOption({ name, suggested, frequency, onChange }: TaskOptionProps) {
  const { t } = useTranslation('tidy');

  return (
    <OptionCard
      label={name}
      checked={frequency !== undefined}
      onCheckedChange={(checked) => {
        onChange(checked ? suggested : undefined);
      }}
    >
      {frequency !== undefined && (
        <FrequencyFields
          value={frequency}
          onChange={onChange}
          label={`${t('frequency.label')} – ${name}`}
        />
      )}
    </OptionCard>
  );
}
