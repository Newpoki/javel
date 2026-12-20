import { useTranslation } from '@javel/shared-i18n';
import { Button } from '@javel/shared-ui/components/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@javel/shared-ui/components/card';
import { FloatingActionButton } from '@javel/shared-ui/components/floating-action-button';
import { Sheet } from '@javel/shared-ui/components/sheet';
import { useNow } from '@javel/shared-ui/hooks/use-now';
import { useHouses, useRooms, useTidyEvents } from '@javel/tidy-data';
import { getRouteApi, Link, useNavigate, useRouter, useRouterState } from '@javel/tidy-router';
import { ArrowLeftIcon, PlusIcon, SparklesIcon } from 'lucide-react';
import { useRef, useState } from 'react';

import { AddTasksForm } from './add-tasks-form.tsx';
import { RoomMenu } from './room-menu.tsx';
import { RoomNotFound } from './room-not-found.tsx';
import { TaskActions } from './task-actions.tsx';
import { TaskCard } from './task-card.tsx';
import { useLocalizedName } from './use-localized-name.ts';

const route = getRouteApi('/_authenticated/houses/$houseId/rooms/$roomId');

/** The task whose actions are open, named by the address. */
function useOpenTaskId(): string | undefined {
  const params = useRouterState({ select: ({ matches }) => matches.at(-1)?.params });
  return params !== undefined && 'taskId' in params ? params.taskId : undefined;
}

/**
 * A room and its tasks. Tapping a task replaces it with its actions, at an address of their
 * own, so that the back button of a phone closes them. Only the owner of the house
 * changes the room and its tasks, which the floating button adds.
 */
export function RoomPage() {
  const { t } = useTranslation('tidy');
  const nameOf = useLocalizedName();
  const { houseId, roomId } = route.useParams();
  const room = useRooms().find(
    (candidate) => candidate.id === roomId && candidate.houseId === houseId,
  );
  const isOwner = useHouses().some(({ id, role }) => id === houseId && role === 'owner');
  useTidyEvents();
  const openTaskId = useOpenTaskId();
  const navigate = useNavigate();
  const { history } = useRouter();
  const now = useNow();
  const [adding, setAdding] = useState(false);
  /** The task that just earned points, while its coin jumps. */
  const [celebratedTaskId, setCelebratedTaskId] = useState<string>();
  /** Whether the address without actions is right behind in the history. */
  const openedHere = useRef(false);

  if (room === undefined) {
    return <RoomNotFound />;
  }

  const openTask = (taskId: string) => {
    setCelebratedTaskId(undefined);
    void navigate({
      to: '/houses/$houseId/rooms/$roomId/tasks/$taskId',
      params: { houseId, roomId, taskId },
      replace: openTaskId !== undefined,
      resetScroll: false,
    });
    openedHere.current ||= openTaskId === undefined;
  };
  const closeTask = () => {
    if (openedHere.current) {
      openedHere.current = false;
      history.back();
    } else {
      void navigate({
        to: '/houses/$houseId/rooms/$roomId',
        params: { houseId, roomId },
        replace: true,
        resetScroll: false,
      });
    }
  };

  return (
    <div className="flex flex-col gap-6 pb-24">
      <div className="flex items-start gap-1">
        <Button variant="ghost" size="icon-lg" className="-ml-2 shrink-0" asChild>
          <Link to="/houses/$houseId" params={{ houseId }} aria-label={t('room.back')}>
            <ArrowLeftIcon aria-hidden />
          </Link>
        </Button>
        <h1 className="min-w-0 flex-1 text-2xl font-semibold break-words">{nameOf(room.name)}</h1>
        {isOwner && <RoomMenu room={room} />}
      </div>

      {room.tasks.length === 0 ? (
        <Card className="items-center text-center">
          <SparklesIcon className="size-10 text-muted-foreground" aria-hidden />
          <CardHeader className="w-full">
            <CardTitle>
              <h2>{t('room.empty.title')}</h2>
            </CardTitle>
            <CardDescription>
              {isOwner ? t('room.empty.description') : t('room.empty.guest')}
            </CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {room.tasks.map((task) => (
            <li key={task.id}>
              {task.id === openTaskId ? (
                <TaskActions
                  task={task}
                  roomId={roomId}
                  canEdit={isOwner}
                  onCelebrate={() => {
                    setCelebratedTaskId(task.id);
                  }}
                  onClose={closeTask}
                />
              ) : (
                <TaskCard
                  task={task}
                  now={now}
                  celebrated={task.id === celebratedTaskId}
                  onCelebrated={() => {
                    setCelebratedTaskId(undefined);
                  }}
                  onOpen={() => {
                    openTask(task.id);
                  }}
                />
              )}
            </li>
          ))}
        </ul>
      )}

      {isOwner && (
        <>
          <FloatingActionButton
            aria-label={t('room.addTasks')}
            onClick={() => {
              setAdding(true);
            }}
          >
            <PlusIcon aria-hidden />
          </FloatingActionButton>
          <Sheet open={adding} onOpenChange={setAdding}>
            <AddTasksForm
              room={room}
              onDone={() => {
                setAdding(false);
              }}
            />
          </Sheet>
        </>
      )}
    </div>
  );
}

/** The page of a room shows the actions of its tasks: their route adds nothing below it. */
export function TaskRoute() {
  return null;
}
