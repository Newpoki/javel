import type { Tag } from '@javel/accountant-utils';
import { useTranslation } from '@javel/shared-i18n';
import { MultiCombobox } from '@javel/shared-ui/components/combobox';

import { TAG_CLASSES } from './tag-chip.tsx';

export type TagFilterProps = {
  tags: readonly Tag[];
  /** The ids of the chosen tags; every transaction shows without any. */
  value: readonly string[];
  onChange: (tagIds: string[]) => void;
};

/** Chooses the tags whose transactions to look at. */
export function TagFilter({ tags, value, onChange }: TagFilterProps) {
  const { t } = useTranslation('accountant');

  return (
    <MultiCombobox
      aria-label={t('filter.tags')}
      placeholder={t('filter.allTags')}
      options={tags.map(({ id, name, color }) => ({
        value: id,
        label: name,
        chipClassName: TAG_CLASSES[color],
      }))}
      values={value}
      onValuesChange={onChange}
    />
  );
}
