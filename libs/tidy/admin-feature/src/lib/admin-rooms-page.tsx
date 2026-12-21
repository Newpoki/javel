import { useTranslation } from '@javel/shared-i18n';
import { Sheet } from '@javel/shared-ui/components/sheet';
import { useCatalog } from '@javel/tidy-data';
import { useLocalizedName } from '@javel/tidy-feature';
import type { RoomType } from '@javel/tidy-utils';
import { useState } from 'react';

import { AdminHeader } from './admin-header.tsx';
import { AdminRow } from './admin-row.tsx';
import { RoomTypeForm } from './room-type-form.tsx';

/** The rooms of the catalogue. */
export function AdminRoomsPage() {
  const { t } = useTranslation('tidyAdmin');
  const nameOf = useLocalizedName();
  const { roomTypes, taskPresets } = useCatalog();
  const [open, setOpen] = useState(false);
  const [edited, setEdited] = useState<RoomType>();

  const openForm = (roomType?: RoomType) => {
    setEdited(roomType);
    setOpen(true);
  };

  return (
    <div className="flex flex-col gap-6">
      <AdminHeader
        addLabel={t('rooms.add')}
        onAdd={() => {
          openForm();
        }}
      />
      <ul className="divide-y border-y">
        {roomTypes.map((roomType) => (
          <AdminRow
            key={roomType.id}
            name={nameOf(roomType.name)}
            details={[
              t('rooms.taskCount', {
                count: taskPresets.filter(({ roomTypeIds }) => roomTypeIds.includes(roomType.id))
                  .length,
              }),
              ...(roomType.isCustom ? [t('rooms.custom')] : []),
            ]}
            onEdit={() => {
              openForm(roomType);
            }}
          />
        ))}
      </ul>
      <Sheet open={open} onOpenChange={setOpen}>
        <RoomTypeForm
          roomType={edited}
          onDone={() => {
            setOpen(false);
          }}
        />
      </Sheet>
    </div>
  );
}
