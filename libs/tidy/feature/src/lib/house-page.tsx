import { useTranslation } from '@javel/shared-i18n';
import { Button } from '@javel/shared-ui/components/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@javel/shared-ui/components/card';
import { FloatingActionButton } from '@javel/shared-ui/components/floating-action-button';
import { useHouses, useRooms } from '@javel/tidy-data';
import { getRouteApi, Link } from '@javel/tidy-router';
import { ArrowLeftIcon, DoorOpenIcon, PlusIcon } from 'lucide-react';
import { useState } from 'react';

import { AddRoomDrawer } from './add-room-drawer.tsx';
import { HouseMenu } from './house-menu.tsx';
import { HouseNotFound } from './house-not-found.tsx';
import { RoomCard } from './room-card.tsx';
import { useNow } from './use-now.ts';

const route = getRouteApi('/_authenticated/houses/$houseId/');

/** A house: its rooms and how clean they are; the floating button adds one. */
export function HousePage() {
  const { t } = useTranslation('tidy');
  const { houseId } = route.useParams();
  const house = useHouses().find(({ id }) => id === houseId);
  const rooms = useRooms().filter((room) => room.houseId === houseId);
  const now = useNow();
  const [adding, setAdding] = useState(false);

  if (house === undefined) {
    return <HouseNotFound />;
  }

  return (
    <div className="flex flex-col gap-6 pb-24">
      <div className="flex items-start gap-1">
        <Button variant="ghost" size="icon-lg" className="-ml-2 shrink-0" asChild>
          <Link to="/houses" aria-label={t('house.back')}>
            <ArrowLeftIcon aria-hidden />
          </Link>
        </Button>
        <h1 className="min-w-0 flex-1 text-2xl font-semibold break-words">{house.name}</h1>
        <HouseMenu house={house} />
      </div>

      {rooms.length === 0 ? (
        <Card className="items-center text-center">
          <DoorOpenIcon className="size-10 text-muted-foreground" aria-hidden />
          <CardHeader className="w-full">
            <CardTitle>
              <h2>{t('rooms.empty.title')}</h2>
            </CardTitle>
            <CardDescription>{t('rooms.empty.description')}</CardDescription>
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

      <FloatingActionButton
        aria-label={t('rooms.add')}
        onClick={() => {
          setAdding(true);
        }}
      >
        <PlusIcon aria-hidden />
      </FloatingActionButton>
      <AddRoomDrawer houseId={houseId} open={adding} onOpenChange={setAdding} />
    </div>
  );
}
