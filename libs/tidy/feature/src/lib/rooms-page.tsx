import { useTranslation } from '@javel/shared-i18n';
import { Card, CardDescription, CardHeader, CardTitle } from '@javel/shared-ui/components/card';
import { FloatingActionButton } from '@javel/shared-ui/components/floating-action-button';
import { InstallDrawer } from '@javel/shared-ui/components/install-drawer';
import { useRooms } from '@javel/tidy-data';
import { HouseIcon, PlusIcon } from 'lucide-react';
import { useState } from 'react';

import { AddRoomDrawer } from './add-room-drawer.tsx';
import { RoomCard } from './room-card.tsx';
import { useNow } from './use-now.ts';

/** The rooms of the user and how clean they are; the floating button adds one. */
export function RoomsPage() {
  const { t } = useTranslation('tidy');
  const rooms = useRooms();
  const now = useNow();
  const [adding, setAdding] = useState(false);

  return (
    <div className="flex flex-col gap-6 pb-24">
      <h1 className="text-2xl font-semibold">{t('rooms.title')}</h1>

      {rooms.length === 0 ? (
        <Card className="items-center text-center">
          <HouseIcon className="size-10 text-muted-foreground" aria-hidden />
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

      <InstallDrawer app="tidy" name={t('appName')} />
      <FloatingActionButton
        aria-label={t('rooms.add')}
        onClick={() => {
          setAdding(true);
        }}
      >
        <PlusIcon aria-hidden />
      </FloatingActionButton>
      <AddRoomDrawer open={adding} onOpenChange={setAdding} />
    </div>
  );
}
