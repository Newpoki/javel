import { isHttpError } from '@javel/shared-data';
import { sortByIds } from '@javel/shared-utils/order';
import type { Sharing } from '@javel/shared-utils/sharing';
import {
  earnsPoints,
  pointsAgainAt,
  type AddTasksBody,
  type HistoryPage,
  type RoomTypeInput,
  type TaskPresetInput,
  type TidyHouse,
  type TidyRoom,
  type TidyTask,
  type UpdateHouseBody,
  type UpdateTaskBody,
} from '@javel/tidy-utils';
import { useMutation, useQueryClient, type InfiniteData } from '@tanstack/react-query';

import {
  addTasks,
  completeTask,
  createHouse,
  createRoom,
  deleteHistoryEntry,
  deleteHouse,
  deleteRoom,
  deleteRoomType,
  deleteTask,
  deleteTaskPreset,
  leaveHouse,
  removeHouseShare,
  renameRoom,
  reorderHouses,
  saveRoomType,
  saveTaskPreset,
  setHouseImage,
  shareHouse,
  updateHouse,
  updateTask,
  type NewHouseImage,
} from './tidy-api.ts';
import { tidyKeys } from './tidy-queries.ts';

/** Changes of the rooms kept on this device. */
function useRoomsCache() {
  const queryClient = useQueryClient();
  const queryKey = tidyKeys.rooms();
  const update = (change: (rooms: TidyRoom[]) => TidyRoom[]) => {
    queryClient.setQueryData<TidyRoom[]>(queryKey, (rooms) =>
      rooms === undefined ? rooms : change(rooms),
    );
  };

  return {
    update,
    replace: (room: TidyRoom) => {
      update((rooms) => rooms.map((other) => (other.id === room.id ? room : other)));
    },
    /** Loads the rooms again, and the history, which shows their names. */
    refresh: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey }),
        queryClient.invalidateQueries({ queryKey: tidyKeys.history() }),
      ]);
    },
    /** Makes a change at once; gives what undoes it. */
    optimistically: async (change: (rooms: TidyRoom[]) => TidyRoom[]) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<TidyRoom[]>(queryKey);
      update(change);
      return {
        undo: () => {
          queryClient.setQueryData(queryKey, previous);
        },
      };
    },
  };
}

/** Changes of the houses kept on this device. */
function useHousesCache() {
  const queryClient = useQueryClient();
  const queryKey = tidyKeys.houses();
  const update = (change: (houses: TidyHouse[]) => TidyHouse[]) => {
    queryClient.setQueryData<TidyHouse[]>(queryKey, (houses) =>
      houses === undefined ? houses : change(houses),
    );
  };

  return {
    update,
    replace: (house: TidyHouse) => {
      update((houses) => houses.map((other) => (other.id === house.id ? house : other)));
    },
    /** Loads the houses again, and the history, which shows their names. */
    refresh: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey }),
        queryClient.invalidateQueries({ queryKey: tidyKeys.history() }),
      ]);
    },
  };
}

/** Creates a house, without rooms at first. */
export function useCreateHouse() {
  const { update } = useHousesCache();
  return useMutation({
    mutationFn: createHouse,
    onSuccess: (house) => {
      update((houses) => [...houses, house]);
    },
  });
}

/** Orders the houses of the user, given all their ids; those left out go last. */
export function useReorderHouses() {
  const queryClient = useQueryClient();
  const { update } = useHousesCache();
  return useMutation({
    mutationFn: reorderHouses,
    onSuccess: async (_data, houseIds) => {
      // At once, for the list not to jump back until it is loaded again.
      const queryKey = tidyKeys.houses();
      await queryClient.cancelQueries({ queryKey });
      update((houses) => sortByIds(houses, houseIds));
      await queryClient.invalidateQueries({ queryKey });
    },
  });
}

/** Changes the name of a house, and the part of its image to show. */
export function useUpdateHouse() {
  const { replace, refresh } = useHousesCache();
  return useMutation({
    mutationFn: ({ houseId, ...body }: UpdateHouseBody & { houseId: string }) =>
      updateHouse(houseId, body),
    onSuccess: async (house) => {
      replace(house);
      await refresh();
    },
  });
}

/** Gives a house an image, or takes it away. */
export function useSetHouseImage() {
  const { replace } = useHousesCache();
  return useMutation({
    mutationFn: ({ houseId, image }: { houseId: string; image: NewHouseImage | null }) =>
      setHouseImage(houseId, image),
    onSuccess: replace,
  });
}

/** Deletes a house with its rooms and their tasks. */
export const useDeleteHouse = () => useHouseRemoval(deleteHouse);

/** Takes the user out of a house shared with them. */
export const useLeaveHouse = () => useHouseRemoval(leaveHouse);

/** A change taking a house, given its id, away from the user. */
function useHouseRemoval(remove: (houseId: string) => Promise<void>) {
  const houses = useHousesCache();
  const rooms = useRoomsCache();
  return useMutation({
    mutationFn: remove,
    onSuccess: async (_data, houseId) => {
      houses.update((all) => all.filter(({ id }) => id !== houseId));
      rooms.update((all) => all.filter((room) => room.houseId !== houseId));
      await houses.refresh();
    },
  });
}

/** A change of who can access a house. */
function useSharingMutation(houseId: string, change: (variable: string) => Promise<Sharing>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: change,
    onSuccess: async (sharing) => {
      queryClient.setQueryData(tidyKeys.sharing(houseId), sharing);
      // They tell whether they are shared.
      await queryClient.invalidateQueries({ queryKey: tidyKeys.houses(), exact: true });
    },
  });
}

/** Shares a house with one more person, given their email. */
export const useShareHouse = (houseId: string) =>
  useSharingMutation(houseId, (email) => shareHouse(houseId, email));

/** Stops sharing a house with a person, given the id of their share. */
export const useRemoveHouseShare = (houseId: string) =>
  useSharingMutation(houseId, (shareId) => removeHouseShare(houseId, shareId));

const withTasks = (room: TidyRoom, tasks: TidyTask[]): TidyRoom => ({ ...room, tasks });

const changeTask =
  (taskId: string, change: (task: TidyTask) => TidyTask[]) =>
  (rooms: TidyRoom[]): TidyRoom[] =>
    rooms.map((room) =>
      room.tasks.some(({ id }) => id === taskId)
        ? {
            ...room,
            tasks: room.tasks.flatMap((task) => (task.id === taskId ? change(task) : task)),
          }
        : room,
    );

/** Creates a room, empty at first. */
export function useCreateRoom() {
  const { update } = useRoomsCache();
  return useMutation({
    mutationFn: createRoom,
    onSuccess: (room) => {
      update((rooms) => [...rooms, room]);
    },
  });
}

export function useRenameRoom(roomId: string) {
  const { replace, refresh } = useRoomsCache();
  return useMutation({
    mutationFn: (body: Parameters<typeof renameRoom>[1]) => renameRoom(roomId, body),
    onSuccess: async (room) => {
      replace(room);
      await refresh();
    },
  });
}

/** Deletes a room with its tasks. */
export function useDeleteRoom() {
  const { update, refresh } = useRoomsCache();
  return useMutation({
    mutationFn: deleteRoom,
    onSuccess: async (_data, roomId) => {
      update((rooms) => rooms.filter(({ id }) => id !== roomId));
      await refresh();
    },
  });
}

/** Adds tasks to a room, from the catalogue or named by the user. */
export function useAddTasks() {
  const { replace } = useRoomsCache();
  return useMutation({
    mutationFn: ({ roomId, ...body }: AddTasksBody & { roomId: string }) => addTasks(roomId, body),
    onSuccess: replace,
  });
}

/** Changes the name, the room, the frequency and the difficulty of a task. */
export function useUpdateTask(taskId: string) {
  const { update, refresh } = useRoomsCache();
  return useMutation({
    mutationFn: (body: UpdateTaskBody) => updateTask(taskId, body),
    onSuccess: async (task, { roomId }) => {
      update((rooms) =>
        rooms.some((room) => room.id === roomId && room.tasks.some(({ id }) => id === taskId))
          ? changeTask(taskId, () => [task])(rooms)
          : changeTask(taskId, () => [])(rooms).map((room) =>
              room.id === roomId ? withTasks(room, [...room.tasks, task]) : room,
            ),
      );
      await refresh();
    },
  });
}

/** Deletes a task, which leaves its room before the API confirms it. */
export function useDeleteTask() {
  const { optimistically, refresh } = useRoomsCache();
  return useMutation({
    mutationFn: deleteTask,
    onMutate: (taskId) => optimistically(changeTask(taskId, () => [])),
    onError: (_error, _taskId, context) => {
      context?.undo();
    },
    onSettled: refresh,
  });
}

export type CompleteTaskVariables = {
  taskId: string;
  /** When it was done; now by default. */
  doneAt?: Date;
};

/** Sets when a task was last done, showing it before the API confirms it. */
export function useCompleteTask() {
  const { optimistically, refresh } = useRoomsCache();
  return useMutation({
    mutationFn: ({ taskId, doneAt }: CompleteTaskVariables) =>
      completeTask(taskId, doneAt === undefined ? {} : { doneAt: doneAt.toISOString() }),
    onMutate: ({ taskId, doneAt = new Date() }) =>
      optimistically(
        changeTask(taskId, (task) => [
          {
            ...task,
            lastDoneAt: doneAt.toISOString(),
            pointsFrom: earnsPoints(task, doneAt)
              ? pointsAgainAt(doneAt, task.frequency).toISOString()
              : task.pointsFrom,
          },
        ]),
      ),
    onError: (_error, _variables, context) => {
      context?.undo();
    },
    onSettled: refresh,
  });
}

/** Deletes an entry of the history; its task goes back to what it was before. */
export function useDeleteHistoryEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteHistoryEntry,
    onSuccess: (_data, entryId) => {
      queryClient.setQueryData<InfiniteData<HistoryPage>>(tidyKeys.history(), (history) =>
        history === undefined
          ? history
          : {
              ...history,
              pages: history.pages.map((page) => ({
                ...page,
                items: page.items.filter(({ id }) => id !== entryId),
              })),
            },
      );
      // Without waiting: the entry is gone already.
      void queryClient.invalidateQueries({ queryKey: tidyKeys.history() });
      void queryClient.invalidateQueries({ queryKey: tidyKeys.rooms() });
    },
  });
}

/** Whether a kind of room was not deleted because some tasks are offered for it only. */
export function isRoomTypeInUse(error: unknown): boolean {
  return isHttpError(error, 409);
}

/** A change of the catalogue, loaded again afterwards. */
function useCatalogMutation<T>(mutationFn: (variables: T) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: tidyKeys.catalog() }),
  });
}

/** Creates a kind of room, or changes the one named by `id`. */
export const useSaveRoomType = (id?: string) =>
  useCatalogMutation((input: RoomTypeInput) => saveRoomType(id, input));

export const useDeleteRoomType = () => useCatalogMutation(deleteRoomType);

/** Creates a task of the catalogue, or changes the one named by `id`. */
export const useSaveTaskPreset = (id?: string) =>
  useCatalogMutation((input: TaskPresetInput) => saveTaskPreset(id, input));

export const useDeleteTaskPreset = () => useCatalogMutation(deleteTaskPreset);
