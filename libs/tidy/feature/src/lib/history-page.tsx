import { UserAvatar } from '@javel/auth-feature';
import { useLocale, useTranslation } from '@javel/shared-i18n';
import { Badge } from '@javel/shared-ui/components/badge';
import { Button } from '@javel/shared-ui/components/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@javel/shared-ui/components/card';
import { Skeleton } from '@javel/shared-ui/components/skeleton';
import { Timeline, TimelineItem } from '@javel/shared-ui/components/timeline';
import { useOnVisible } from '@javel/shared-ui/hooks/use-on-visible';
import { dateOfDay, formatDay } from '@javel/shared-utils/days';
import { useHistory, useTidyEvents } from '@javel/tidy-data';
import { Link } from '@javel/tidy-router';
import { groupHistory, type HistoryPerson } from '@javel/tidy-utils';
import { CheckIcon, HistoryIcon } from 'lucide-react';

import { DeleteEntryButton } from './delete-entry-button.tsx';
import { DifficultyChip } from './difficulty-chip.tsx';
import { useLocalizedName } from './use-localized-name.ts';

/** Who did what and when: a timeline going back in time, loaded as the user scrolls. */
export function HistoryPage() {
  const { t } = useTranslation('tidy');
  const { locale } = useLocale();
  useTidyEvents();
  const { data, fetchNextPage, hasNextPage, isFetchingNextPage } = useHistory();
  // Grouped all together: a day may go over two pages.
  const days = groupHistory(data.pages.flatMap((page) => page.items));
  const endOfHistory = useOnVisible(
    () => {
      void fetchNextPage();
    },
    { enabled: hasNextPage && !isFetchingNextPage },
  );

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold">{t('history.title')}</h1>
        <p className="text-muted-foreground">{t('history.description')}</p>
      </header>

      {days.length === 0 ? (
        <Card className="items-center text-center">
          <HistoryIcon className="size-10 text-muted-foreground" aria-hidden />
          <CardHeader className="w-full">
            <CardTitle>
              <h2>{t('history.empty.title')}</h2>
            </CardTitle>
            <CardDescription>{t('history.empty.description')}</CardDescription>
          </CardHeader>
          <Button variant="outline" asChild>
            <Link to="/houses">{t('history.empty.link')}</Link>
          </Button>
        </Card>
      ) : (
        <Timeline>
          {days.map(({ day, people }) => (
            <TimelineItem key={day} dotClassName="top-1.5" className="flex flex-col gap-3">
              <h2 className="font-medium first-letter:uppercase">
                <time dateTime={day}>{formatDay(dateOfDay(day), locale)}</time>
              </h2>
              {/* Not drawn far from the screen, the history being long. The room around the cards
                  is for their shadow, cut otherwise. */}
              <div className="-m-2 flex flex-col gap-3 p-2 [contain-intrinsic-size:auto_10rem] [content-visibility:auto]">
                {people.map((person) => (
                  <PersonCard key={person.key} person={person.person} rooms={person.rooms} />
                ))}
              </div>
            </TimelineItem>
          ))}
          {isFetchingNextPage && (
            <TimelineItem dotClassName="top-1.5" aria-hidden>
              <HistoryDaySkeleton />
            </TimelineItem>
          )}
        </Timeline>
      )}
      <div ref={endOfHistory} aria-hidden />
    </div>
  );
}

/** What a person did in a day, room by room, next to their avatar. */
function PersonCard({ person, rooms }: Omit<HistoryPerson, 'key'>) {
  const { t } = useTranslation('tidy');
  const nameOf = useLocalizedName();
  const name = person?.name ?? t('history.deletedAccount');
  const [firstName] = name.split(' ');

  return (
    <Card className="flex-row gap-4 px-4 shadow-sm">
      <div className="flex w-14 shrink-0 flex-col items-center gap-1">
        <UserAvatar user={{ name, image: person?.image ?? null }} size="lg" />
        <span className="w-full truncate text-center text-xs text-muted-foreground" title={name}>
          {person === null ? name : firstName}
        </span>
      </div>
      <ul className="flex min-w-0 flex-1 flex-col gap-4">
        {rooms.map((room) => (
          <li key={room.key} className="flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <h3 className="min-w-0 font-semibold break-words">{nameOf(room.name)}</h3>
              {room.house !== null && (
                <span className="min-w-0 text-xs break-words text-muted-foreground">
                  {room.house.name}
                </span>
              )}
              {room.house?.id === null && (
                <Badge variant="destructive">{t('history.deletedHouse')}</Badge>
              )}
            </div>
            <ul className="flex flex-col gap-1.5">
              {room.tasks.map((task) => (
                <li key={task.key} className="flex items-start gap-2">
                  <span className="mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full bg-pastel-green text-pastel-foreground">
                    <CheckIcon className="size-3" aria-hidden />
                  </span>
                  {/* The chip goes below a name leaving it no room. */}
                  <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="min-w-0 break-words">{nameOf(task.name)}</span>
                    <DifficultyChip difficulty={task.difficulty} points={task.points} />
                  </div>
                  {task.count > 1 && (
                    <span className="text-muted-foreground tabular-nums">
                      {t('history.times', { count: task.count })}
                    </span>
                  )}
                  {task.latest.canDelete && <DeleteEntryButton entry={task.latest} />}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** Placeholder of a day of the history. */
export function HistoryDaySkeleton() {
  return (
    <div className="flex flex-col gap-3">
      <Skeleton className="h-6 w-44" />
      <Skeleton className="h-32 w-full rounded-xl" />
    </div>
  );
}
