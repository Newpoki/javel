import { useLocale, useTranslation } from '@javel/shared-i18n';
import { Input } from '@javel/shared-ui/components/input';
import { Sheet } from '@javel/shared-ui/components/sheet';
import { useCatalog } from '@javel/tidy-data';
import { useFrequencyText, useLocalizedName } from '@javel/tidy-feature';
import type { TaskPreset } from '@javel/tidy-utils';
import { useState } from 'react';

import { AdminHeader } from './admin-header.tsx';
import { AdminRow } from './admin-row.tsx';
import { TaskPresetForm } from './task-preset-form.tsx';

/** A text without case nor accents, to search in it. */
const simplify = (text: string) =>
  text
    .normalize('NFD')
    .replaceAll(/\p{Diacritic}/gu, '')
    .toLowerCase();

/** The tasks of the catalogue, in alphabetical order, with the rooms offering them. */
export function AdminTasksPage() {
  const { t } = useTranslation('tidyAdmin');
  const frequencyText = useFrequencyText();
  const { locale } = useLocale();
  const nameOf = useLocalizedName();
  const { roomTypes, taskPresets } = useCatalog();
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const [edited, setEdited] = useState<TaskPreset>();
  const found = taskPresets
    .filter(({ name }) => simplify(nameOf(name)).includes(simplify(search.trim())))
    .toSorted((a, b) => nameOf(a.name).localeCompare(nameOf(b.name), locale));

  const openForm = (preset?: TaskPreset) => {
    setEdited(preset);
    setOpen(true);
  };

  return (
    <div className="flex flex-col gap-6">
      <AdminHeader
        addLabel={t('tasks.add')}
        onAdd={() => {
          openForm();
        }}
      />
      <Input
        type="search"
        className="h-10"
        aria-label={t('tasks.search')}
        placeholder={t('tasks.search')}
        value={search}
        onChange={(event) => {
          setSearch(event.target.value);
        }}
      />
      {found.length === 0 ? (
        <p className="text-muted-foreground">{t('tasks.noResult')}</p>
      ) : (
        <ul className="divide-y border-y">
          {found.map((preset) => (
            <AdminRow
              key={preset.id}
              name={nameOf(preset.name)}
              details={[
                frequencyText(preset.frequency),
                roomTypes
                  .filter(({ id }) => preset.roomTypeIds.includes(id))
                  .map(({ name }) => nameOf(name))
                  .join(', '),
              ]}
              onEdit={() => {
                openForm(preset);
              }}
            />
          ))}
        </ul>
      )}
      <Sheet open={open} onOpenChange={setOpen}>
        <TaskPresetForm
          preset={edited}
          onDone={() => {
            setOpen(false);
          }}
        />
      </Sheet>
    </div>
  );
}
