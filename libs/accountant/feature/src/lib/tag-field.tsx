import { useTags } from '@javel/accountant-data';
import {
  TAG_COLORS,
  TAG_NAME_MAX_LENGTH,
  type TagColor,
  type TagInput,
} from '@javel/accountant-utils';
import { useTranslation } from '@javel/shared-i18n';
import { MultiCombobox } from '@javel/shared-ui/components/combobox';
import { Field, FieldLabel } from '@javel/shared-ui/components/field';
import { useId } from 'react';

import { TAG_CLASSES } from './tag-chip.tsx';

export type TagFieldProps = {
  value: readonly TagInput[];
  onChange: (tags: TagInput[]) => void;
};

const randomColor = (): TagColor =>
  TAG_COLORS[Math.floor(Math.random() * TAG_COLORS.length)] ?? 'BLUE';

/** An option stands for a tag by its id or, for a new one, by its name. */
const optionOf = (tag: TagInput) => ('id' in tag ? `id:${tag.id}` : `new:${tag.name}`);

/**
 * The tags of a transaction. One that does not exist yet gets a random colour and shows like the
 * others, but is only created with the transaction.
 */
export function TagField({ value, onChange }: TagFieldProps) {
  const { t } = useTranslation('accountant');
  const id = useId();
  const tags = useTags();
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
        options={[...tags, ...drafts].map((tag) => ({
          value: optionOf(tag),
          label: tag.name,
          chipClassName: TAG_CLASSES[tag.color],
        }))}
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
