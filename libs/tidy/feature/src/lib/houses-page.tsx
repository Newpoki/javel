import { useTranslation } from '@javel/shared-i18n';
import { Card, CardDescription, CardHeader, CardTitle } from '@javel/shared-ui/components/card';
import { FloatingActionButton } from '@javel/shared-ui/components/floating-action-button';
import { InstallDrawer } from '@javel/shared-ui/components/install-drawer';
import { ReorderableList, SaveOrderButton } from '@javel/shared-ui/components/reorderable-list';
import { Sheet } from '@javel/shared-ui/components/sheet';
import { useNow } from '@javel/shared-ui/hooks/use-now';
import { useReordering } from '@javel/shared-ui/hooks/use-reordering';
import { useHouses, useReorderHouses, useRooms, useTidyEvents } from '@javel/tidy-data';
import { HouseIcon, PlusIcon } from 'lucide-react';
import { useState } from 'react';

import { HouseCard } from './house-card.tsx';
import { HouseForm } from './house-form.tsx';

/**
 * The houses of the user and how clean they are, which they can reorder; the floating button adds
 * one.
 */
export function HousesPage() {
  const { t } = useTranslation('tidy');
  const houses = useHouses();
  const rooms = useRooms();
  useTidyEvents();
  const now = useNow();
  const [adding, setAdding] = useState(false);
  const { mutateAsync: reorderHouses } = useReorderHouses();
  const reordering = useReordering({ enabled: houses.length > 0, onSave: reorderHouses });

  return (
    <div className="flex flex-col gap-6 pb-24">
      <h1 className="text-2xl font-semibold">{t('houses.title')}</h1>

      {houses.length === 0 ? (
        <Card className="items-center text-center">
          <HouseIcon className="size-10 text-muted-foreground" aria-hidden />
          <CardHeader className="w-full">
            <CardTitle>
              <h2>{t('houses.empty.title')}</h2>
            </CardTitle>
            <CardDescription>{t('houses.empty.description')}</CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <ReorderableList
          className="grid grid-cols-1 gap-3 md:grid-cols-2"
          items={houses}
          reordering={reordering}
          renderItem={(house, active) => (
            <HouseCard
              house={house}
              tasks={rooms
                .filter(({ houseId }) => houseId === house.id)
                .flatMap((room) => room.tasks)}
              now={now}
              reordering={active}
            />
          )}
        />
      )}

      <InstallDrawer app="tidy" name={t('appName')} />
      {reordering.order !== undefined ? (
        <SaveOrderButton reordering={reordering} />
      ) : (
        <FloatingActionButton
          aria-label={t('houses.add')}
          onClick={() => {
            setAdding(true);
          }}
        >
          <PlusIcon aria-hidden />
        </FloatingActionButton>
      )}
      <Sheet open={adding} onOpenChange={setAdding}>
        <HouseForm
          onDone={() => {
            setAdding(false);
          }}
        />
      </Sheet>
    </div>
  );
}
