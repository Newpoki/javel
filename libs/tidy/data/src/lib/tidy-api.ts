import { httpClient } from '@javel/shared-data';
import { sharingSchema, type Sharing } from '@javel/shared-utils/sharing';
import {
  catalogSchema,
  historyDeletionSchema,
  historyPageSchema,
  roomTypeSchema,
  taskPresetSchema,
  tidyHouseSchema,
  tidyRoomSchema,
  tidyTaskSchema,
  type AddTasksBody,
  type Catalog,
  type CompleteTaskBody,
  type CreateRoomBody,
  type HistoryDeletion,
  type HistoryPage,
  type HouseBody,
  type HouseOrderBody,
  type ImagePosition,
  type RenameRoomBody,
  type RoomType,
  type RoomTypeInput,
  type TaskPreset,
  type TaskPresetInput,
  type TidyHouse,
  type TidyRoom,
  type TidyTask,
  type UpdateHouseBody,
  type UpdateTaskBody,
} from '@javel/tidy-utils';
import { z } from 'zod';

/** Calls of the Tidy API; responses are checked against the shared contract. */

const path = (...segments: string[]) => `/tidy/${segments.map(encodeURIComponent).join('/')}`;

export async function fetchCatalog(): Promise<Catalog> {
  const response = await httpClient.get<unknown>(path('catalog'));
  return catalogSchema.parse(response.data);
}

export async function fetchHouses(): Promise<TidyHouse[]> {
  const response = await httpClient.get<unknown>(path('houses'));
  return z.array(tidyHouseSchema).parse(response.data);
}

/** Orders the houses for the user only. */
export async function reorderHouses(houseIds: readonly string[]): Promise<void> {
  await httpClient.put(path('house-order'), {
    houseIds: [...houseIds],
  } satisfies HouseOrderBody);
}

export async function createHouse(body: HouseBody): Promise<TidyHouse> {
  const response = await httpClient.post<unknown>(path('houses'), body);
  return tidyHouseSchema.parse(response.data);
}

export async function updateHouse(houseId: string, body: UpdateHouseBody): Promise<TidyHouse> {
  const response = await httpClient.patch<unknown>(path('houses', houseId), body);
  return tidyHouseSchema.parse(response.data);
}

export async function deleteHouse(houseId: string): Promise<void> {
  await httpClient.delete(path('houses', houseId));
}

/** An image to send, and the part of it to show. */
export type NewHouseImage = { content: Blob; position: ImagePosition };

/** Gives a house an image, sent as is, or takes it away. */
export async function setHouseImage(
  houseId: string,
  image: NewHouseImage | null,
): Promise<TidyHouse> {
  const url = path('houses', houseId, 'image');
  const response =
    image === null
      ? await httpClient.delete<unknown>(url)
      : await httpClient.put<unknown>(url, image.content, {
          headers: { 'Content-Type': image.content.type },
          params: image.position,
        });
  return tidyHouseSchema.parse(response.data);
}

export async function fetchHouseSharing(houseId: string): Promise<Sharing> {
  const response = await httpClient.get<unknown>(path('houses', houseId, 'sharing'));
  return sharingSchema.parse(response.data);
}

/** Shares a house with one more person. */
export async function shareHouse(houseId: string, email: string): Promise<Sharing> {
  const response = await httpClient.post<unknown>(path('houses', houseId, 'shares'), {
    emails: [email],
  });
  return sharingSchema.parse(response.data);
}

export async function removeHouseShare(houseId: string, shareId: string): Promise<Sharing> {
  const response = await httpClient.delete<unknown>(path('houses', houseId, 'shares', shareId));
  return sharingSchema.parse(response.data);
}

/** Takes the user out of a house shared with them. */
export async function leaveHouse(houseId: string): Promise<void> {
  await httpClient.delete(path('houses', houseId, 'membership'));
}

export async function fetchRooms(): Promise<TidyRoom[]> {
  const response = await httpClient.get<unknown>(path('rooms'));
  return z.array(tidyRoomSchema).parse(response.data);
}

export async function createRoom(body: CreateRoomBody): Promise<TidyRoom> {
  const response = await httpClient.post<unknown>(path('rooms'), body);
  return tidyRoomSchema.parse(response.data);
}

export async function renameRoom(roomId: string, body: RenameRoomBody): Promise<TidyRoom> {
  const response = await httpClient.patch<unknown>(path('rooms', roomId), body);
  return tidyRoomSchema.parse(response.data);
}

export async function deleteRoom(roomId: string): Promise<void> {
  await httpClient.delete(path('rooms', roomId));
}

export async function addTasks(roomId: string, body: AddTasksBody): Promise<TidyRoom> {
  const response = await httpClient.post<unknown>(path('rooms', roomId, 'tasks'), body);
  return tidyRoomSchema.parse(response.data);
}

export async function updateTask(taskId: string, body: UpdateTaskBody): Promise<TidyTask> {
  const response = await httpClient.put<unknown>(path('tasks', taskId), body);
  return tidyTaskSchema.parse(response.data);
}

export async function deleteTask(taskId: string): Promise<void> {
  await httpClient.delete(path('tasks', taskId));
}

export async function completeTask(taskId: string, body: CompleteTaskBody): Promise<TidyTask> {
  const response = await httpClient.post<unknown>(path('tasks', taskId, 'completions'), body);
  return tidyTaskSchema.parse(response.data);
}

export async function fetchHistoryPage(cursor?: string): Promise<HistoryPage> {
  const response = await httpClient.get<unknown>(path('history'), {
    params: cursor === undefined ? {} : { cursor },
  });
  return historyPageSchema.parse(response.data);
}

/** Tells what deleting an entry of the history would do to its task. */
export async function fetchHistoryDeletion(entryId: string): Promise<HistoryDeletion> {
  const response = await httpClient.get<unknown>(path('history', entryId, 'deletion'));
  return historyDeletionSchema.parse(response.data);
}

export async function deleteHistoryEntry(entryId: string): Promise<void> {
  await httpClient.delete(path('history', entryId));
}

/** Creates a kind of room, or changes the one named by `id`. */
export async function saveRoomType(id: string | undefined, body: RoomTypeInput): Promise<RoomType> {
  const response =
    id === undefined
      ? await httpClient.post<unknown>(path('admin', 'room-types'), body)
      : await httpClient.put<unknown>(path('admin', 'room-types', id), body);
  return roomTypeSchema.parse(response.data);
}

export async function deleteRoomType(id: string): Promise<void> {
  await httpClient.delete(path('admin', 'room-types', id));
}

/** Creates a task of the catalogue, or changes the one named by `id`. */
export async function saveTaskPreset(
  id: string | undefined,
  body: TaskPresetInput,
): Promise<TaskPreset> {
  const response =
    id === undefined
      ? await httpClient.post<unknown>(path('admin', 'task-presets'), body)
      : await httpClient.put<unknown>(path('admin', 'task-presets', id), body);
  return taskPresetSchema.parse(response.data);
}

export async function deleteTaskPreset(id: string): Promise<void> {
  await httpClient.delete(path('admin', 'task-presets', id));
}
