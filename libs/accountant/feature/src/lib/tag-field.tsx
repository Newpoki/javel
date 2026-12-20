import { useTags } from '@javel/accountant-data';
import {
  TAG_PRESETS,
  TAG_NAME_MAX_LENGTH,
  type TagPreset,
  type TagInput,
} from '@javel/accountant-utils';
import { useTranslation } from '@javel/shared-i18n';
import { MultiCombobox } from '@javel/shared-ui/components/combobox';
import { Field, FieldLabel } from '@javel/shared-ui/components/field';
import { useId } from 'react';

import { tagOption } from './tag-chip.tsx';

export type TagFieldProps = {
  /** The account whose tags are offered. */
  accountId: string;
  value: readonly TagInput[];
  onChange: (tags: TagInput[]) => void;
};

const randomColor = (): TagPreset =>
  TAG_PRESETS[Math.floor(Math.random() * TAG_PRESETS.length)] ?? 'BLUE';

/** An option stands for a tag by its id or, for a new one, by its name. */
const optionOf = (tag: TagInput) => ('id' in tag ? `id:${tag.id}` : `new:${tag.name}`);

/**
 * The tags of a transaction. One that does not exist yet gets a random colour and shows like the
 * others, but is only created with the transaction.
 */
export function TagField({ accountId, value, onChange }: TagFieldProps) {
  const { t } = useTranslation('accountant');
  const id = useId();
  const tags = useTags(accountId);
  const drafts = value.flatMap((tag) => ('id' in tag ? [] : [tag]));
  const inputs = new Map<string, TagInput>(
    [...tags.map((tag) => ({ id: tag.id })), ...drafts].map((tag) => [optionOf(tag), tag]),
  );

  return (
    <Field>
      <FieldLabel htmlFor={id}>{t('tagField.label')}</FieldLabel>
      <MultiCombobox
        id={id}
        placeholder={t('tagField.placeholder')}
        options={[...tags, ...drafts].map((tag) => tagOption(optionOf(tag), tag))}
        values={value.map(optionOf)}
        onValuesChange={(options) => {
          onChange(options.flatMap((option) => inputs.get(option) ?? []));
        }}
        creation={{
          maxLength: TAG_NAME_MAX_LENGTH,
          onCreate: (name) => {
            onChange([...value, { name, color: randomColor() }]);
          },
        }}
      />
    </Field>
  );
}
