import { useLocale, useTranslation } from '@javel/shared-i18n';
import { Button } from '@javel/shared-ui/components/button';
import { Combobox } from '@javel/shared-ui/components/combobox';
import { Field, FieldLabel } from '@javel/shared-ui/components/field';
import { Sheet, SheetForm } from '@javel/shared-ui/components/sheet';
import { Skeleton } from '@javel/shared-ui/components/skeleton';
import { toast } from '@javel/shared-ui/components/sonner';
import { useCatalogOnDemand, useCreateRoom } from '@javel/tidy-data';
import { tidyNameSchema, type TidyRoom } from '@javel/tidy-utils';
import { ArrowRightIcon } from 'lucide-react';
import { useId, useState } from 'react';

import { AddTasksForm } from './add-tasks-form.tsx';
import { CatalogError } from './catalog-error.tsx';
import { NameField } from './name-field.tsx';
import { useLocalizedName } from './use-localized-name.ts';

export type AddRoomDrawerProps = {
  houseId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/**
 * Adds a room to a house in two steps: which one and its name, which creates it, then its tasks. Closing
 * the drawer at the second step keeps the room, without tasks.
 */
export function AddRoomDrawer({ houseId, open, onOpenChange }: AddRoomDrawerProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <AddRoomSteps
        houseId={houseId}
        onDone={() => {
          onOpenChange(false);
        }}
      />
    </Sheet>
  );
}

function AddRoomSteps({ houseId, onDone }: { houseId: string; onDone: () => void }) {
  const [room, setRoom] = useState<TidyRoom>();

  return room === undefined ? (
    <RoomForm houseId={houseId} onCreated={setRoom} />
  ) : (
    <AddTasksForm room={room} onDone={onDone} />
  );
}

function RoomForm({
  houseId,
  onCreated,
}: {
  houseId: string;
  onCreated: (room: TidyRoom) => void;
}) {
  const { t } = useTranslation('tidy');
  const { locale } = useLocale();
  const nameOf = useLocalizedName();
  const catalog = useCatalogOnDemand(true);
  const createRoom = useCreateRoom();
  const typeFieldId = useId();
  const [roomTypeId, setRoomTypeId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const isValid = roomTypeId !== null && tidyNameSchema.safeParse(name).success;

  const chooseType = (id: string) => {
    const type = catalog.data?.roomTypes.find((candidate) => candidate.id === id);
    setRoomTypeId(id);
    // Whatever was typed: the name follows the room.
    setName(type === undefined || type.isCustom ? '' : nameOf(type.name));
  };

  const submit = async () => {
    if (!isValid || createRoom.isPending) {
      return;
    }
    try {
      onCreated(await createRoom.mutateAsync({ houseId, roomTypeId, name: name.trim(), locale }));
    } catch {
      toast.error(t('addRoom.failed'));
    }
  };

  return (
    <SheetForm
      title={t('addRoom.title')}
      description={t('addRoom.description')}
      onSubmit={() => {
        void submit();
      }}
      footer={
        <Button
          type="submit"
          className="h-12 rounded-full px-5 text-base shadow-lg standalone:mr-3"
          disabled={!isValid || createRoom.isPending}
        >
          {t('addRoom.next')}
          <ArrowRightIcon aria-hidden />
        </Button>
      }
    >
      {catalog.isError && catalog.data === undefined ? (
        <CatalogError
          onRetry={() => {
            void catalog.refetch();
          }}
        />
      ) : (
        <>
          <Field>
            <FieldLabel htmlFor={typeFieldId}>{t('addRoom.type')}</FieldLabel>
            {catalog.data === undefined ? (
              <Skeleton className="h-10 w-full rounded-lg" aria-busy="true" />
            ) : (
              <Combobox
                id={typeFieldId}
                options={catalog.data.roomTypes.map((type) => ({
                  value: type.id,
                  label: nameOf(type.name),
                }))}
                value={roomTypeId}
                onValueChange={chooseType}
                placeholder={t('addRoom.typePlaceholder')}
              />
            )}
          </Field>
          {/* Starts anew with each room, whose custom name is not missing yet. */}
          <NameField key={roomTypeId} label={t('addRoom.name')} value={name} onChange={setName} />
        </>
      )}
    </SheetForm>
  );
}
