import type { ImageType } from '@javel/shared-utils';

import {
  CENTERED_IMAGE,
  HISTORY_PAGE_SIZE,
  type AddTasksBody,
  type Catalog,
  type CreateRoomBody,
  type HistoryEntry,
  type HistoryPage,
  type HouseBody,
  type RenameRoomBody,
  type RoomType,
  type RoomTypeInput,
  type TaskPreset,
  type TaskPresetInput,
  type TidyHouse,
  type TidyRoom,
  type TidyTask,
  type ImagePosition,
  type UpdateHouseBody,
  type UpdateTaskBody,
} from './lib/contract.ts';
import { nameRoom, rename } from './lib/names.ts';

/** In Node.js and browsers alike, whose types this library does without. */
declare function structuredClone<T>(value: T): T;

/** A small catalogue: two rooms sharing a task, each with its own, and the custom room. */
export const TEST_CATALOG: Catalog = {
  roomTypes: [
    { id: 'kitchen', name: { fr: 'Cuisine', en: 'Kitchen' }, isCustom: false },
    { id: 'garage', name: { fr: 'Garage', en: 'Garage' }, isCustom: false },
    { id: 'custom', name: { fr: 'Personnalisée', en: 'Custom' }, isCustom: true },
  ],
  taskPresets: [
    {
      id: 'clean-oven',
      name: { fr: 'Nettoyer le four', en: 'Clean oven' },
      frequency: { every: 1, unit: 'MONTH' },
      roomTypeIds: ['kitchen'],
    },
    {
      id: 'clean-car',
      name: { fr: 'Laver la voiture', en: 'Clean car' },
      frequency: { every: 2, unit: 'MONTH' },
      roomTypeIds: ['garage'],
    },
    {
      id: 'vacuum-floor',
      name: { fr: 'Passer l’aspirateur', en: 'Vacuum floor' },
      frequency: { every: 1, unit: 'WEEK' },
      roomTypeIds: ['kitchen', 'custom'],
    },
  ],
};

type HouseImage = { id: string; contentType: ImageType };
type PlacedImage = HouseImage & { position: ImagePosition };
type StoredHouse = TidyHouse & { ownerId: string; imageType: ImageType };
type StoredRoom = TidyRoom & { ownerId: string };
type StoredEntry = HistoryEntry & { ownerId: string; taskId: string | null };

export type InMemoryTidyOptions = {
  catalog?: Catalog;
  /** Houses of `owner` to start with. */
  houses?: TidyHouse[];
  /** Rooms of `owner` to start with. */
  rooms?: TidyRoom[];
  history?: HistoryEntry[];
  owner?: string;
  now?: () => Date;
};

/** The data of Tidy kept in memory: behind the API's tests and the mocks of the web application. */
export function createInMemoryTidy({
  catalog: initialCatalog = TEST_CATALOG,
  houses: initialHouses = [],
  rooms: initialRooms = [],
  history: initialHistory = [],
  owner = 'mock-user',
  now = () => new Date(),
}: InMemoryTidyOptions = {}) {
  const catalog = structuredClone(initialCatalog);
  let houses: StoredHouse[] = structuredClone(initialHouses).map((house) =>
    Object.assign(house, { ownerId: owner, imageType: 'image/jpeg' as const }),
  );
  let rooms: StoredRoom[] = structuredClone(initialRooms).map((room) =>
    Object.assign(room, { ownerId: owner }),
  );
  let history: StoredEntry[] = structuredClone(initialHistory).map((entry) =>
    Object.assign(entry, { ownerId: owner, taskId: null }),
  );
  let sequence = 0;
  const nextId = (prefix: string) => `${prefix}-${String(++sequence)}`;

  const present = ({ ownerId: _owner, ...room }: StoredRoom): TidyRoom => structuredClone(room);
  const presentHouse = ({ ownerId: _owner, imageType: _type, ...house }: StoredHouse): TidyHouse =>
    structuredClone(house);
  const imageOf = ({ imageId, imageType }: StoredHouse): HouseImage | null =>
    imageId === null ? null : { id: imageId, contentType: imageType };
  const findHouse = (ownerId: string, houseId: string) =>
    houses.find((house) => house.id === houseId && house.ownerId === ownerId);
  const findRoom = (ownerId: string, roomId: string) =>
    rooms.find((room) => room.id === roomId && room.ownerId === ownerId);
  const findTask = (ownerId: string, taskId: string) => {
    for (const room of rooms.filter((candidate) => candidate.ownerId === ownerId)) {
      const task = room.tasks.find(({ id }) => id === taskId);
      if (task !== undefined) {
        return { room, task };
      }
    }
    return undefined;
  };

  return {
    /** Every cleaning recorded, for tests to check. */
    get history() {
      return history;
    },

    async getCatalog(): Promise<Catalog> {
      return structuredClone(catalog);
    },

    async listHouses(ownerId: string): Promise<TidyHouse[]> {
      return houses.filter((house) => house.ownerId === ownerId).map(presentHouse);
    },

    async createHouse(ownerId: string, { name }: HouseBody): Promise<TidyHouse> {
      const house: StoredHouse = {
        id: nextId('house'),
        ownerId,
        name,
        imageId: null,
        imagePosition: CENTERED_IMAGE,
        imageType: 'image/jpeg',
      };
      houses.push(house);
      return presentHouse(house);
    },

    async updateHouse(
      ownerId: string,
      houseId: string,
      { name, imagePosition }: UpdateHouseBody,
    ): Promise<TidyHouse | null> {
      const house = findHouse(ownerId, houseId);
      if (house === undefined) {
        return null;
      }
      house.name = name;
      house.imagePosition = imagePosition ?? house.imagePosition;
      history = history.map((entry) =>
        entry.house?.id === houseId ? { ...entry, house: { id: houseId, name } } : entry,
      );
      return presentHouse(house);
    },

    async getHouseImage(ownerId: string, houseId: string): Promise<HouseImage | null> {
      const house = findHouse(ownerId, houseId);
      return house === undefined ? null : imageOf(house);
    },

    async setHouseImage(
      ownerId: string,
      houseId: string,
      image: PlacedImage | null,
    ): Promise<{ house: TidyHouse; previous: HouseImage | null } | null> {
      const house = findHouse(ownerId, houseId);
      if (house === undefined) {
        return null;
      }
      const previous = imageOf(house);
      house.imageId = image?.id ?? null;
      house.imagePosition = image?.position ?? CENTERED_IMAGE;
      house.imageType = image?.contentType ?? house.imageType;
      return { house: presentHouse(house), previous };
    },

    async deleteHouse(
      ownerId: string,
      houseId: string,
    ): Promise<{ image: HouseImage | null } | null> {
      const house = findHouse(ownerId, houseId);
      if (house === undefined) {
        return null;
      }
      houses = houses.filter(({ id }) => id !== houseId);
      rooms = rooms.filter((room) => room.houseId !== houseId);
      history = history.map((entry) =>
        entry.house?.id === houseId
          ? { ...entry, roomId: null, house: { id: null, name: house.name } }
          : entry,
      );
      return { image: imageOf(house) };
    },

    async listRooms(ownerId: string): Promise<TidyRoom[]> {
      return rooms.filter((room) => room.ownerId === ownerId).map(present);
    },

    async createRoom(
      ownerId: string,
      body: CreateRoomBody,
    ): Promise<TidyRoom | 'HOUSE_NOT_FOUND' | 'ROOM_TYPE_NOT_FOUND'> {
      if (findHouse(ownerId, body.houseId) === undefined) {
        return 'HOUSE_NOT_FOUND';
      }
      const type = catalog.roomTypes.find(({ id }) => id === body.roomTypeId);
      if (type === undefined) {
        return 'ROOM_TYPE_NOT_FOUND';
      }
      const room: StoredRoom = {
        id: nextId('room'),
        ownerId,
        houseId: body.houseId,
        roomTypeId: type.id,
        name: nameRoom(type, body),
        tasks: [],
      };
      rooms.push(room);
      return present(room);
    },

    async renameRoom(
      ownerId: string,
      roomId: string,
      body: RenameRoomBody,
    ): Promise<TidyRoom | null> {
      const room = findRoom(ownerId, roomId);
      if (room === undefined) {
        return null;
      }
      const name = rename(room.name, body);
      room.name = name;
      history = history.map((entry) =>
        entry.roomId === roomId ? { ...entry, roomName: name } : entry,
      );
      return present(room);
    },

    async deleteRoom(ownerId: string, roomId: string): Promise<boolean> {
      if (findRoom(ownerId, roomId) === undefined) {
        return false;
      }
      rooms = rooms.filter(({ id }) => id !== roomId);
      history = history.map((entry) =>
        entry.roomId === roomId ? { ...entry, roomId: null } : entry,
      );
      return true;
    },

    async addTasks(
      ownerId: string,
      roomId: string,
      { tasks }: AddTasksBody,
    ): Promise<TidyRoom | null> {
      const room = findRoom(ownerId, roomId);
      if (room === undefined) {
        return null;
      }
      for (const task of tasks) {
        if (!('presetId' in task)) {
          room.tasks.push({
            id: nextId('task'),
            presetId: null,
            name: { fr: task.name, en: task.name },
            frequency: task.frequency,
            lastDoneAt: now().toISOString(),
          });
          continue;
        }
        const { presetId, frequency } = task;
        const preset = catalog.taskPresets.find(({ id }) => id === presetId);
        if (preset !== undefined && !room.tasks.some((added) => added.presetId === presetId)) {
          room.tasks.push({
            id: nextId('task'),
            presetId,
            name: preset.name,
            frequency,
            lastDoneAt: now().toISOString(),
          });
        }
      }
      return present(room);
    },

    async updateTask(
      ownerId: string,
      taskId: string,
      { roomId, frequency, ...typed }: UpdateTaskBody,
    ): Promise<TidyTask | 'ROOM_NOT_FOUND' | null> {
      const found = findTask(ownerId, taskId);
      const destination = findRoom(ownerId, roomId);
      if (found === undefined) {
        return null;
      }
      const { room, task } = found;
      if (destination === undefined || destination.houseId !== room.houseId) {
        return 'ROOM_NOT_FOUND';
      }
      Object.assign(task, { name: rename(task.name, typed), frequency });
      if (room !== destination) {
        room.tasks = room.tasks.filter(({ id }) => id !== taskId);
        destination.tasks.push(task);
      }
      history = history.map((entry) =>
        entry.taskId === taskId ? { ...entry, taskName: task.name } : entry,
      );
      return structuredClone(task);
    },

    async deleteTask(ownerId: string, taskId: string): Promise<boolean> {
      const found = findTask(ownerId, taskId);
      if (found === undefined) {
        return false;
      }
      found.room.tasks = found.room.tasks.filter(({ id }) => id !== taskId);
      history = history.map((entry) =>
        entry.taskId === taskId ? { ...entry, taskId: null } : entry,
      );
      return true;
    },

    async completeTask(ownerId: string, taskId: string, doneAt: Date): Promise<TidyTask | null> {
      const found = findTask(ownerId, taskId);
      if (found === undefined) {
        return null;
      }
      const { room, task } = found;
      const house = findHouse(ownerId, room.houseId);
      const moment = doneAt.toISOString();
      const [latest] = history
        .filter((entry) => entry.taskId === taskId)
        .toSorted((a, b) => b.doneAt.localeCompare(a.doneAt));
      if (latest !== undefined && latest.doneAt > moment) {
        latest.doneAt = moment;
      } else {
        history.push({
          id: nextId('completion'),
          ownerId,
          taskId,
          taskName: task.name,
          roomId: room.id,
          roomName: room.name,
          house: house === undefined ? null : { id: house.id, name: house.name },
          doneAt: moment,
          doneBy: { id: ownerId, name: ownerId, image: null },
        });
      }
      task.lastDoneAt = moment;
      return structuredClone(task);
    },

    async getHistory(
      ownerId: string,
      { cursor, limit = HISTORY_PAGE_SIZE }: { cursor?: string | undefined; limit?: number } = {},
    ): Promise<HistoryPage> {
      const entries = history
        .filter((entry) => entry.ownerId === ownerId)
        .toSorted((a, b) => b.doneAt.localeCompare(a.doneAt) || b.id.localeCompare(a.id));
      const start = cursor === undefined ? 0 : entries.findIndex(({ id }) => id === cursor) + 1;
      const items = entries.slice(start, start + limit);
      return {
        items: items.map(({ ownerId: _owner, taskId: _task, ...entry }) => entry),
        nextCursor: entries.length > start + limit ? (items.at(-1)?.id ?? null) : null,
      };
    },

    async createRoomType({ name }: RoomTypeInput): Promise<RoomType> {
      const type = { id: nextId('room-type'), name, isCustom: false };
      catalog.roomTypes.splice(catalog.roomTypes.length - 1, 0, type);
      return type;
    },

    async updateRoomType(id: string, { name }: RoomTypeInput): Promise<RoomType | null> {
      const type = catalog.roomTypes.find((candidate) => candidate.id === id);
      return type === undefined ? null : Object.assign(type, { name });
    },

    async deleteRoomType(
      id: string,
    ): Promise<'ROOM_TYPE_NOT_FOUND' | 'ROOM_TYPE_IS_CUSTOM' | 'ROOM_TYPE_IN_USE' | null> {
      const type = catalog.roomTypes.find((candidate) => candidate.id === id);
      if (type === undefined) {
        return 'ROOM_TYPE_NOT_FOUND';
      }
      if (type.isCustom) {
        return 'ROOM_TYPE_IS_CUSTOM';
      }
      if (catalog.taskPresets.some(({ roomTypeIds }) => roomTypeIds.every((of) => of === id))) {
        return 'ROOM_TYPE_IN_USE';
      }
      catalog.roomTypes = catalog.roomTypes.filter((candidate) => candidate !== type);
      for (const preset of catalog.taskPresets) {
        preset.roomTypeIds = preset.roomTypeIds.filter((of) => of !== id);
      }
      for (const room of rooms.filter(({ roomTypeId }) => roomTypeId === id)) {
        room.roomTypeId = null;
      }
      return null;
    },

    async createTaskPreset(input: TaskPresetInput): Promise<TaskPreset | 'ROOM_TYPE_NOT_FOUND'> {
      if (!input.roomTypeIds.every((id) => catalog.roomTypes.some((type) => type.id === id))) {
        return 'ROOM_TYPE_NOT_FOUND';
      }
      const preset = { ...input, id: nextId('task-preset') };
      catalog.taskPresets.push(preset);
      return preset;
    },

    async updateTaskPreset(
      id: string,
      input: TaskPresetInput,
    ): Promise<TaskPreset | 'ROOM_TYPE_NOT_FOUND' | null> {
      const preset = catalog.taskPresets.find((candidate) => candidate.id === id);
      if (preset === undefined) {
        return null;
      }
      return input.roomTypeIds.every((of) => catalog.roomTypes.some((type) => type.id === of))
        ? Object.assign(preset, input)
        : 'ROOM_TYPE_NOT_FOUND';
    },

    async deleteTaskPreset(id: string): Promise<boolean> {
      const count = catalog.taskPresets.length;
      catalog.taskPresets = catalog.taskPresets.filter((preset) => preset.id !== id);
      for (const task of rooms.flatMap((room) => room.tasks)) {
        if (task.presetId === id) {
          task.presetId = null;
        }
      }
      return catalog.taskPresets.length < count;
    },
  };
}

export type InMemoryTidy = ReturnType<typeof createInMemoryTidy>;
