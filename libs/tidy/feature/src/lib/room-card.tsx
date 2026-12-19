import { useTranslation } from '@javel/shared-i18n';
import { Card, CardDescription, CardTitle } from '@javel/shared-ui/components/card';
import { Skeleton } from '@javel/shared-ui/components/skeleton';
import { Link } from '@javel/tidy-router';
import { roomCleanliness, type TidyRoom } from '@javel/tidy-utils';

import { CleanlinessMeter, CleanlinessMeterSkeleton } from './cleanliness-meter.tsx';
import { useLocalizedName } from './use-localized-name.ts';

/** A room in the list, leading to its tasks: how many it has, and how clean it is. */
export function RoomCard({ room, now }: { room: TidyRoom; now: Date }) {
  const { t } = useTranslation('tidy');
  const name = useLocalizedName()(room.name);
  const cleanliness = roomCleanliness(room.tasks, now);

  return (
    <Card className="relative min-h-18 flex-row items-center px-4 py-3 transition-colors hover:bg-muted/50 has-[a:focus-visible]:ring-3 has-[a:focus-visible]:ring-ring/50">
      <div className="min-w-0 flex-1">
        <CardTitle>
          <h2 className="truncate">
            {/* The link covers the whole card. */}
            <Link
              to="/rooms/$roomId"
              params={{ roomId: room.id }}
              className="outline-none after:absolute after:inset-0"
            >
              {name}
            </Link>
          </h2>
        </CardTitle>
        <CardDescription className="text-xs">
          {room.tasks.length === 0
            ? t('rooms.noTasks')
            : t('rooms.taskCount', { count: room.tasks.length })}
        </CardDescription>
      </div>
      {cleanliness !== null && (
        <CleanlinessMeter cleanliness={cleanliness} label={t('cleanliness.room', { name })} />
      )}
    </Card>
  );
}

/** Placeholder of {@link RoomCard}. */
export function RoomCardSkeleton() {
  return (
    <Card className="min-h-18 flex-row items-center px-4 py-3">
      <div className="flex flex-1 flex-col gap-1.5">
        <Skeleton className="h-5 w-28" />
        <Skeleton className="h-4 w-16" />
      </div>
      <CleanlinessMeterSkeleton />
    </Card>
  );
}
