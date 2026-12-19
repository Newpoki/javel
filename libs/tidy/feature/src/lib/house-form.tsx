import { useTranslation } from '@javel/shared-i18n';
import { Button } from '@javel/shared-ui/components/button';
import { toast } from '@javel/shared-ui/components/sonner';
import { useCreateHouse, useRenameHouse } from '@javel/tidy-data';
import { tidyNameSchema, type TidyHouse } from '@javel/tidy-utils';
import { useState } from 'react';

import { NameField } from './name-field.tsx';
import { SheetForm } from './sheet.tsx';

export type HouseFormProps = {
  /** The house to change; a new one without it. */
  house?: TidyHouse;
  /** Called once it is saved. */
  onDone: () => void;
};

/** Creates a house, or changes one. */
export function HouseForm({ house, onDone }: HouseFormProps) {
  const { t } = useTranslation('tidy');
  const createHouse = useCreateHouse();
  const renameHouse = useRenameHouse();
  const [name, setName] = useState(house?.name ?? '');
  const [isSaving, setIsSaving] = useState(false);
  const canSave = tidyNameSchema.safeParse(name).success && !isSaving;

  const submit = async () => {
    if (!canSave) {
      return;
    }
    setIsSaving(true);
    const body = { name: name.trim() };
    try {
      await (house === undefined
        ? createHouse.mutateAsync(body)
        : renameHouse.mutateAsync({ houseId: house.id, ...body }));
    } catch {
      toast.error(t(house === undefined ? 'addHouse.failed' : 'house.editFailed'));
      setIsSaving(false);
      return;
    }
    onDone();
  };

  return (
    <SheetForm
      title={t(house === undefined ? 'addHouse.title' : 'house.editTitle')}
      description={t(house === undefined ? 'addHouse.description' : 'house.editTitle')}
      onSubmit={() => {
        void submit();
      }}
      footer={
        <Button type="submit" size="lg" className="w-full" disabled={!canSave}>
          {t(house === undefined ? 'addHouse.save' : 'house.save')}
        </Button>
      }
    >
      <NameField label={t('house.name')} value={name} onChange={setName} />
    </SheetForm>
  );
}
