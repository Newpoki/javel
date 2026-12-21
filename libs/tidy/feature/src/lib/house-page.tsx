import { useTranslation } from '@javel/shared-i18n';
import { Card, CardDescription, CardHeader, CardTitle } from '@javel/shared-ui/components/card';
import { FloatingActionButton } from '@javel/shared-ui/components/floating-action-button';
import { useNow } from '@javel/shared-ui/hooks/use-now';
import { useHouses, useRooms, useTidyEvents } from '@javel/tidy-data';
import { getRouteApi } from '@javel/tidy-router';
import { DoorOpenIcon, PlusIcon } from 'lucide-react';
import { useState } from 'react';

import { AddRoomDrawer } from './add-room-drawer.tsx';
import { HouseHeader } from './house-header.tsx';
import { HouseNotFound } from './house-not-found.tsx';
import { RoomCard } from './room-card.tsx';

const route = getRouteApi('/_authenticated/houses/$houseId/');

/** A house: its rooms and how clean they are; the floating button of its owner adds one. */
export function HousePage() {
  const { t } = useTranslation('tidy');
  const { houseId } = route.useParams();
  const house = useHouses().find(({ id }) => id === houseId);
  const rooms = useRooms().filter((room) => room.houseId === houseId);
  useTidyEvents();
  const now = useNow();
  const [adding, setAdding] = useState(false);

  if (house === undefined) {
    return <HouseNotFound />;
  }
  const isOwner = house.role === 'owner';

  return (
    <div className="flex flex-col gap-6 pb-24">
      <HouseHeader house={house} />

      {rooms.length === 0 ? (
        <Card className="items-center text-center">
          <DoorOpenIcon className="size-10 text-muted-foreground" aria-hidden />
          <CardHeader className="w-full">
            <CardTitle>
              <h2>{t('rooms.empty.title')}</h2>
            </CardTitle>
            <CardDescription>
              {isOwner ? t('rooms.empty.description') : t('rooms.empty.guest')}
            </CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {rooms.map((room) => (
            <li key={room.id}>
              <RoomCard room={room} now={now} />
            </li>
          ))}
        </ul>
      )}

      {isOwner && (
        <>
          <FloatingActionButton
            aria-label={t('rooms.add')}
            onClick={() => {
              setAdding(true);
            }}
          >
            <PlusIcon aria-hidden />
          </FloatingActionButton>
          <AddRoomDrawer houseId={houseId} open={adding} onOpenChange={setAdding} />
        </>
      )}
    </div>
  );
}
