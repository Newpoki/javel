import { useTranslation } from '@javel/shared-i18n';
import { Button } from '@javel/shared-ui/components/button';
import {
  CUSTOM_TASK_NAME_MAX_LENGTH,
  customTaskSchema,
  DEFAULT_DIFFICULTY,
  type CustomTask,
  type Difficulty,
  type Frequency,
} from '@javel/tidy-utils';
import { useRef } from 'react';

import { DifficultyField } from './difficulty-field.tsx';
import {
  draftFrequency,
  FrequencyFields,
  readFrequency,
  type FrequencyDraft,
} from './frequency-fields.tsx';
import { NameField } from './name-field.tsx';
import { OptionCard } from './option-card.tsx';

/** What users choose for a task, whose frequency may not be valid yet. */
export type TaskSettings = { frequency: FrequencyDraft; difficulty: Difficulty };

/** A task being named, with its settings. */
export type CustomTaskDraft = TaskSettings & { name: string };

const SUGGESTED_FREQUENCY: Frequency = { every: 1, unit: 'WEEK' };

const newDraft = (): CustomTaskDraft => ({
  name: '',
  frequency: draftFrequency(SUGGESTED_FREQUENCY),
  difficulty: DEFAULT_DIFFICULTY,
});

/** The task typed; null while its name or its frequency is not valid. */
export function readCustomTask({ frequency, ...draft }: CustomTaskDraft): CustomTask | null {
  return customTaskSchema.safeParse({ ...draft, frequency: readFrequency(frequency) }).data ?? null;
}

export type CustomTaskOptionProps = {
  /** Undefined while the card is closed. */
  draft: CustomTaskDraft | undefined;
  onChange: (draft: CustomTaskDraft | undefined) => void;
  /** Called with a valid draft, for it to join the tasks to choose from. */
  onAdd: (draft: CustomTaskDraft) => void;
};

/** The card adding a task of one's own, which closes once it is added, ready for another one. */
export function CustomTaskOption({ draft, onChange, onAdd }: CustomTaskOptionProps) {
  const { t } = useTranslation('tidy');
  const switchRef = useRef<HTMLButtonElement>(null);
  const isValid = draft !== undefined && readCustomTask(draft) !== null;

  const add = () => {
    if (isValid) {
      onAdd(draft);
      // The button and the fields go away with the focus.
      switchRef.current?.focus();
    }
  };

  return (
    <OptionCard
      label={t('customTask.label')}
      checked={draft !== undefined}
      switchRef={switchRef}
      onCheckedChange={(checked) => {
        onChange(checked ? newDraft() : undefined);
      }}
      action={
        <Button type="button" size="sm" disabled={!isValid} onClick={add}>
          {t('customTask.add')}
        </Button>
      }
    >
      {draft !== undefined && (
        <div
          className="contents"
          onKeyDown={(event) => {
            // Enter adds this task, instead of sending the whole form.
            if (event.key === 'Enter' && event.target instanceof HTMLInputElement) {
              event.preventDefault();
              add();
            }
          }}
        >
          <NameField
            label={t('customTask.name')}
            value={draft.name}
            maxLength={CUSTOM_TASK_NAME_MAX_LENGTH}
            onChange={(name) => {
              onChange({ ...draft, name });
            }}
          />
          <FrequencyFields
            value={draft.frequency}
            onChange={(frequency) => {
              onChange({ ...draft, frequency });
            }}
            label={`${t('frequency.label')} – ${t('customTask.label')}`}
          />
          <DifficultyField
            value={draft.difficulty}
            onChange={(difficulty) => {
              onChange({ ...draft, difficulty });
            }}
            label={t('difficulty.label')}
            taskName={t('customTask.label')}
          />
        </div>
      )}
    </OptionCard>
  );
}
