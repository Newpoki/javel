import { useTranslation } from '@javel/shared-i18n';
import type { AddTasksBody, TaskPreset } from '@javel/tidy-utils';

import {
  CustomTaskOption,
  readCustomTask,
  type CustomTaskDraft,
  type TaskSettings,
} from './custom-task-option.tsx';
import { DifficultyField } from './difficulty-field.tsx';
import { draftFrequency, FrequencyFields, readFrequency } from './frequency-fields.tsx';
import { OptionCard } from './option-card.tsx';
import { useLocalizedName } from './use-localized-name.ts';

/** A task the user named, offered among the others from then on. */
type AddedTask = {
  key: string;
  name: string;
  /** The settings it was added with, which it starts again from once switched off. */
  suggested: TaskSettings;
  /** Undefined while the task is not chosen. */
  settings: TaskSettings | undefined;
};

/** The tasks chosen, with the settings of each; the others keep theirs out of it. */
export type TaskSelection = {
  presets: Readonly<Record<string, TaskSettings>>;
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
    ...Object.entries(presets).map(([presetId, { difficulty, ...typed }]) => {
      const frequency = readFrequency(typed.frequency);
      return frequency === null ? null : { presetId, frequency, difficulty };
    }),
    ...added.flatMap(({ name, settings }) =>
      settings === undefined ? [] : [readCustomTask({ name, ...settings })],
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
 * Tasks to switch on, each opening on its settings. Switching one off forgets what was
 * chosen: it starts again from its suggested settings. The first card names a task of one's own, which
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
        onAdd={({ name, ...settings }) => {
          const task = {
            key: `added-${String(selection.added.length)}`,
            name: name.trim(),
            suggested: settings,
            settings,
          };
          onChange({ ...selection, added: [...selection.added, task], draft: undefined });
        }}
      />
      {selection.added.map((task) => (
        <TaskOption
          key={task.key}
          name={task.name}
          suggested={task.suggested}
          settings={task.settings}
          onChange={(settings) => {
            onChange({
              ...selection,
              added: selection.added.map((other) =>
                other.key === task.key ? { ...other, settings } : other,
              ),
            });
          }}
        />
      ))}
      {presets.map((preset) => (
        <TaskOption
          key={preset.id}
          name={nameOf(preset.name)}
          suggested={{
            frequency: draftFrequency(preset.frequency),
            difficulty: preset.difficulty,
          }}
          settings={selection.presets[preset.id]}
          onChange={(settings) => {
            const { [preset.id]: _removed, ...others } = selection.presets;
            onChange({
              ...selection,
              presets: settings === undefined ? others : { ...others, [preset.id]: settings },
            });
          }}
        />
      ))}
    </ul>
  );
}

type TaskOptionProps = {
  name: string;
  suggested: TaskSettings;
  /** Undefined while the task is not chosen. */
  settings: TaskSettings | undefined;
  onChange: (settings: TaskSettings | undefined) => void;
};

function TaskOption({ name, suggested, settings, onChange }: TaskOptionProps) {
  const { t } = useTranslation('tidy');

  return (
    <OptionCard
      label={name}
      checked={settings !== undefined}
      onCheckedChange={(checked) => {
        onChange(checked ? suggested : undefined);
      }}
    >
      {settings !== undefined && (
        <>
          <FrequencyFields
            value={settings.frequency}
            onChange={(frequency) => {
              onChange({ ...settings, frequency });
            }}
            label={`${t('frequency.label')} – ${name}`}
          />
          <DifficultyField
            value={settings.difficulty}
            onChange={(difficulty) => {
              onChange({ ...settings, difficulty });
            }}
            label={t('difficulty.label')}
            taskName={name}
          />
        </>
      )}
    </OptionCard>
  );
}
