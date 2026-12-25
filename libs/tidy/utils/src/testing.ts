import type { ImageType } from '@javel/shared-utils/images';
import { sortByIds } from '@javel/shared-utils/order';
import {
  presentSharing,
  roleOf,
  SHARE_MAX_MEMBERS,
  type Audience,
  type Person,
  type ShareRefusal,
  type Sharing,
  type SharingUser,
} from '@javel/shared-utils/sharing';

import {
  CENTERED_IMAGE,
  DIFFICULTY_POINTS,
  HISTORY_PAGE_SIZE,
  type AddTasksBody,
  type Catalog,
  type CreateRoomBody,
  type HistoryDeletion,
  type HistoryEntry,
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
import { pointsAgainAt } from './lib/points.ts';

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
      difficulty: 'HARD',
      roomTypeIds: ['kitchen'],
    },
    {
      id: 'clean-car',
      name: { fr: 'Laver la voiture', en: 'Clean car' },
      frequency: { every: 2, unit: 'MONTH' },
      difficulty: 'HARD',
      roomTypeIds: ['garage'],
    },
    {
      id: 'vacuum-floor',
      name: { fr: 'Passer l’aspirateur', en: 'Vacuum floor' },
      frequency: { every: 1, unit: 'WEEK' },
      difficulty: 'MEDIUM',
      roomTypeIds: ['kitchen', 'custom'],
    },
  ],
};

/** Where a page of the history starts: after this entry, which may be gone. */
type Cursor = { date: Date; id: string };
type HouseImage = { id: string; contentType: ImageType };
type PlacedImage = HouseImage & { position: ImagePosition };
type StoredHouse = Omit<TidyHouse, 'role' | 'shared'> & {
  ownerId: string;
  imageType: ImageType;
  shares: { id: string; email: string }[];
};
type StoredRoom = TidyRoom & { ownerId: string };
type StoredEntry = Omit<HistoryEntry, 'canDelete'> & {
  ownerId: string;
  taskId: string | null;
  /** When it earned its points, whatever its date becomes; null without any. */
  earnedAt: string | null;
};

/** Who the houses are shared with, or who shares them. */
export const TEST_GUEST = {
  id: 'grace',
  name: 'Grace Hopper',
  email: 'grace@example.com',
  image: null,
};

export type InMemoryTidyOptions = {
  catalog?: Catalog;
  /**
   * Houses to start with, as `owner` sees them: shared with them by {@link TEST_GUEST} when they
   * are a guest, with her when they share it.
   */
  houses?: TidyHouse[];
  /** Their rooms. */
  rooms?: TidyRoom[];
  /** What was done there; `taskId` names the task, when it still exists. */
  history?: (HistoryEntry & { taskId?: string })[];
  owner?: SharingUser;
  /** The users known to the application, with their verified email. */
  people?: readonly (Person & { email: string })[];
  now?: () => Date;
};

/** The data of Tidy kept in memory: behind the API's tests and the mocks of the web application. */
export function createInMemoryTidy({
  catalog: initialCatalog = TEST_CATALOG,
  houses: initialHouses = [],
  rooms: initialRooms = [],
  history: initialHistory = [],
  owner = { id: 'mock-user', email: 'ada@example.com' },
  people = [TEST_GUEST],
  now = () => new Date(),
}: InMemoryTidyOptions = {}) {
  const catalog = structuredClone(initialCatalog);
  let houses: StoredHouse[] = structuredClone(initialHouses).map(({ role, shared, ...house }) =>
    Object.assign(house, {
      ownerId: role === 'owner' ? owner.id : TEST_GUEST.id,
      imageType: 'image/jpeg' as const,
      shares: shared
        ? [
            {
              id: `share-${house.id}`,
              email: role === 'owner' ? TEST_GUEST.email : (owner.email ?? ''),
            },
          ]
        : [],
    }),
  );
  const ownerOf = (houseId: string | null | undefined) =>
    houses.find(({ id }) => id === houseId)?.ownerId ?? owner.id;
  let rooms: StoredRoom[] = structuredClone(initialRooms).map((room) =>
    Object.assign(room, { ownerId: ownerOf(room.houseId) }),
  );
  let history: StoredEntry[] = structuredClone(initialHistory).map(
    ({ canDelete: _canDelete, taskId = null, ...entry }) =>
      Object.assign(entry, {
        ownerId: ownerOf(entry.house?.id),
        taskId,
        earnedAt: entry.points > 0 ? entry.doneAt : null,
      }),
  );
  /** When the tasks were added. */
  const addedAt = new Map(
    rooms.flatMap(({ tasks }) => tasks.map((task) => [task.id, task.lastDoneAt] as const)),
  );
  /** The houses that each user placed, in their order, by user id. */
  const orders = new Map<string, readonly string[]>();
  let sequence = 0;
  const nextId = (prefix: string) => `${prefix}-${String(++sequence)}`;

  const present = ({ ownerId: _owner, ...room }: StoredRoom): TidyRoom => structuredClone(room);
  const presentHouse = (
    user: SharingUser,
    { ownerId, imageType: _type, shares, ...house }: StoredHouse,
  ): TidyHouse =>
    structuredClone({ ...house, role: roleOf(user, ownerId), shared: shares.length > 0 });
  const imageOf = ({ imageId, imageType }: StoredHouse): HouseImage | null =>
    imageId === null ? null : { id: imageId, contentType: imageType };
  const personOf = (id: string): Person => {
    const person = people.find((candidate) => candidate.id === id);
    return { id, name: person?.name ?? id, image: person?.image ?? null };
  };
  const canAccess = ({ id, email }: SharingUser, { ownerId, shares }: StoredHouse) =>
    ownerId === id || shares.some((share) => share.email === email);
  const accessibleHouses = (user: SharingUser) => houses.filter((house) => canAccess(user, house));
  const accessibleRooms = (user: SharingUser) => {
    const ids = new Set(accessibleHouses(user).map(({ id }) => id));
    return rooms.filter((room) => room.ownerId === user.id || ids.has(room.houseId));
  };
  /** Of the user's own. */
  const findHouse = (user: SharingUser, houseId: string) =>
    houses.find((house) => house.id === houseId && house.ownerId === user.id);
  const findRoom = (user: SharingUser, roomId: string) =>
    rooms.find((room) => room.id === roomId && room.ownerId === user.id);
  const findTask = (candidates: readonly StoredRoom[], taskId: string) => {
    for (const room of candidates) {
      const task = room.tasks.find(({ id }) => id === taskId);
      if (task !== undefined) {
        return { room, task };
      }
    }
    return undefined;
  };
  const findOwnTask = (user: SharingUser, taskId: string) =>
    findTask(
      rooms.filter((room) => room.ownerId === user.id),
      taskId,
    );
  const sharingOf = (user: SharingUser, { ownerId, shares }: StoredHouse): Sharing => ({
    owner: personOf(ownerId),
    ...presentSharing({ user, ownerId, shares, people }),
  });

  /** What is recorded of a task, the latest first. */
  const historyOf = (taskId: string) =>
    history
      .filter((entry) => entry.taskId === taskId)
      .toSorted((a, b) => b.doneAt.localeCompare(a.doneAt) || b.id.localeCompare(a.id));
  /** From when a task earns points: it did already, or it was just added. */
  const pointsFromOf = ({ id, frequency, pointsFrom }: TidyTask): string => {
    const earned = historyOf(id)
      .flatMap(({ earnedAt }) => earnedAt ?? [])
      .toSorted()
      .at(-1);
    return earned === undefined
      ? (addedAt.get(id) ?? pointsFrom)
      : pointsAgainAt(new Date(earned), frequency).toISOString();
  };
  const planDeletion = (user: SharingUser, entryId: string): HistoryDeletion | null => {
    const entry = history.find(({ id, ownerId }) => id === entryId && ownerId === user.id);
    if (entry === undefined) {
      return null;
    }
    const { taskId } = entry;
    if (taskId === null) {
      return { task: 'GONE' };
    }
    const [latest, previous] = historyOf(taskId);
    const before = previous?.doneAt ?? addedAt.get(taskId);
    return latest?.id !== entryId || before === undefined
      ? { task: 'UNCHANGED' }
      : { task: 'REVERTED', lastDoneAt: before };
  };

  return {
    /** Every cleaning recorded, for tests to check. */
    get history() {
      return history;
    },

    async getCatalog(): Promise<Catalog> {
      return structuredClone(catalog);
    },

    async listHouses(user: SharingUser): Promise<TidyHouse[]> {
      return sortByIds(accessibleHouses(user), orders.get(user.id) ?? []).map((house) =>
        presentHouse(user, house),
      );
    },

    async reorderHouses(user: SharingUser, houseIds: readonly string[]): Promise<void> {
      orders.set(user.id, houseIds);
    },

    async createHouse(user: SharingUser, { name }: HouseBody): Promise<TidyHouse> {
      const house: StoredHouse = {
        id: nextId('house'),
        ownerId: user.id,
        name,
        imageId: null,
        imagePosition: CENTERED_IMAGE,
        imageType: 'image/jpeg',
        shares: [],
      };
      houses.push(house);
      return presentHouse(user, house);
    },

    async updateHouse(
      user: SharingUser,
      houseId: string,
      { name, imagePosition }: UpdateHouseBody,
    ): Promise<TidyHouse | null> {
      const house = findHouse(user, houseId);
      if (house === undefined) {
        return null;
      }
      house.name = name;
      house.imagePosition = imagePosition ?? house.imagePosition;
      history = history.map((entry) =>
        entry.house?.id === houseId ? { ...entry, house: { id: houseId, name } } : entry,
      );
      return presentHouse(user, house);
    },

    async getHouseImage(user: SharingUser, houseId: string): Promise<HouseImage | null> {
      const house = accessibleHouses(user).find(({ id }) => id === houseId);
      return house === undefined ? null : imageOf(house);
    },

    async setHouseImage(
      user: SharingUser,
      houseId: string,
      image: PlacedImage | null,
    ): Promise<{ house: TidyHouse; previous: HouseImage | null } | null> {
      const house = findHouse(user, houseId);
      if (house === undefined) {
        return null;
      }
      const previous = imageOf(house);
      house.imageId = image?.id ?? null;
      house.imagePosition = image?.position ?? CENTERED_IMAGE;
      house.imageType = image?.contentType ?? house.imageType;
      return { house: presentHouse(user, house), previous };
    },

    async deleteHouse(
      user: SharingUser,
      houseId: string,
    ): Promise<{ image: HouseImage | null } | null> {
      const house = findHouse(user, houseId);
      if (house === undefined) {
        return null;
      }
      houses = houses.filter(({ id }) => id !== houseId);
      rooms = rooms.filter((room) => room.houseId !== houseId);
      history = history.map((entry) =>
        entry.house?.id === houseId
          ? { ...entry, taskId: null, roomId: null, house: { id: null, name: house.name } }
          : entry,
      );
      return { image: imageOf(house) };
    },

    async getHouseSharing(user: SharingUser, houseId: string): Promise<Sharing | null> {
      const house = accessibleHouses(user).find(({ id }) => id === houseId);
      return house === undefined ? null : sharingOf(user, house);
    },

    async shareHouse(
      user: SharingUser,
      houseId: string,
      emails: readonly string[],
    ): Promise<Sharing | ShareRefusal | null> {
      const house = findHouse(user, houseId);
      if (house === undefined) {
        return null;
      }
      if (user.email !== null && emails.includes(user.email)) {
        return 'OWN_EMAIL';
      }
      const added = [...new Set(emails)].filter(
        (email) => !house.shares.some((share) => share.email === email),
      );
      if (house.shares.length + added.length > SHARE_MAX_MEMBERS) {
        return 'TOO_MANY_MEMBERS';
      }
      house.shares.push(...added.map((email) => ({ id: nextId('share'), email })));
      return sharingOf(user, house);
    },

    async removeHouseShare(
      user: SharingUser,
      houseId: string,
      shareId: string,
    ): Promise<Sharing | null> {
      const house = findHouse(user, houseId);
      if (house === undefined || !house.shares.some(({ id }) => id === shareId)) {
        return null;
      }
      house.shares = house.shares.filter(({ id }) => id !== shareId);
      return sharingOf(user, house);
    },

    async leaveHouse({ email }: SharingUser, houseId: string): Promise<boolean> {
      const house = houses.find(({ id }) => id === houseId);
      if (house === undefined || !house.shares.some((share) => share.email === email)) {
        return false;
      }
      house.shares = house.shares.filter((share) => share.email !== email);
      return true;
    },

    async getAudience(
      place: { houseId: string } | { roomId: string } | { taskId: string } | { entryId: string },
    ): Promise<(Audience & { houseId: string }) | null> {
      const isPlace = (room: StoredRoom) =>
        'roomId' in place
          ? room.id === place.roomId
          : 'taskId' in place && room.tasks.some(({ id }) => id === place.taskId);
      const houseOf = () => {
        if ('houseId' in place) {
          return place.houseId;
        }
        return 'entryId' in place
          ? history.find(({ id }) => id === place.entryId)?.house?.id
          : rooms.find(isPlace)?.houseId;
      };
      const houseId = houseOf();
      const house = houses.find(({ id }) => id === houseId);
      return house === undefined
        ? null
        : {
            houseId: house.id,
            ownerId: house.ownerId,
            emails: house.shares.map(({ email }) => email),
          };
    },

    async listRooms(user: SharingUser): Promise<TidyRoom[]> {
      return accessibleRooms(user).map(present);
    },

    async createRoom(
      user: SharingUser,
      body: CreateRoomBody,
    ): Promise<TidyRoom | 'HOUSE_NOT_FOUND' | 'ROOM_TYPE_NOT_FOUND'> {
      if (findHouse(user, body.houseId) === undefined) {
        return 'HOUSE_NOT_FOUND';
      }
      const type = catalog.roomTypes.find(({ id }) => id === body.roomTypeId);
      if (type === undefined) {
        return 'ROOM_TYPE_NOT_FOUND';
      }
      const room: StoredRoom = {
        id: nextId('room'),
        ownerId: user.id,
        houseId: body.houseId,
        roomTypeId: type.id,
        name: nameRoom(type, body),
        tasks: [],
      };
      rooms.push(room);
      return present(room);
    },

    async renameRoom(
      user: SharingUser,
      roomId: string,
      body: RenameRoomBody,
    ): Promise<TidyRoom | null> {
      const room = findRoom(user, roomId);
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

    async deleteRoom(user: SharingUser, roomId: string): Promise<boolean> {
      if (findRoom(user, roomId) === undefined) {
        return false;
      }
      rooms = rooms.filter(({ id }) => id !== roomId);
      history = history.map((entry) =>
        entry.roomId === roomId ? { ...entry, taskId: null, roomId: null } : entry,
      );
      return true;
    },

    async addTasks(
      user: SharingUser,
      roomId: string,
      { tasks }: AddTasksBody,
    ): Promise<TidyRoom | null> {
      const room = findRoom(user, roomId);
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
            difficulty: task.difficulty,
            lastDoneAt: now().toISOString(),
            pointsFrom: now().toISOString(),
          });
          continue;
        }
        const { presetId, frequency, difficulty } = task;
        const preset = catalog.taskPresets.find(({ id }) => id === presetId);
        if (preset !== undefined && !room.tasks.some((added) => added.presetId === presetId)) {
          room.tasks.push({
            id: nextId('task'),
            presetId,
            name: preset.name,
            frequency,
            difficulty,
            lastDoneAt: now().toISOString(),
            pointsFrom: now().toISOString(),
          });
        }
      }
      for (const task of room.tasks) {
        if (!addedAt.has(task.id)) {
          addedAt.set(task.id, task.lastDoneAt);
        }
      }
      return present(room);
    },

    async updateTask(
      user: SharingUser,
      taskId: string,
      { roomId, frequency, difficulty, ...typed }: UpdateTaskBody,
    ): Promise<TidyTask | 'ROOM_NOT_FOUND' | null> {
      const found = findOwnTask(user, taskId);
      const destination = findRoom(user, roomId);
      if (found === undefined) {
        return null;
      }
      const { room, task } = found;
      if (destination === undefined || destination.houseId !== room.houseId) {
        return 'ROOM_NOT_FOUND';
      }
      Object.assign(task, { name: rename(task.name, typed), frequency, difficulty });
      task.pointsFrom = pointsFromOf(task);
      if (room !== destination) {
        room.tasks = room.tasks.filter(({ id }) => id !== taskId);
        destination.tasks.push(task);
      }
      history = history.map((entry) =>
        entry.taskId === taskId ? { ...entry, taskName: task.name } : entry,
      );
      return structuredClone(task);
    },

    async deleteTask(user: SharingUser, taskId: string): Promise<boolean> {
      const found = findOwnTask(user, taskId);
      if (found === undefined) {
        return false;
      }
      found.room.tasks = found.room.tasks.filter(({ id }) => id !== taskId);
      history = history.map((entry) =>
        entry.taskId === taskId ? { ...entry, taskId: null } : entry,
      );
      return true;
    },

    async completeTask(user: SharingUser, taskId: string, doneAt: Date): Promise<TidyTask | null> {
      const found = findTask(accessibleRooms(user), taskId);
      if (found === undefined) {
        return null;
      }
      const { room, task } = found;
      const house = houses.find(({ id }) => id === room.houseId);
      const moment = doneAt.toISOString();
      const [latest] = historyOf(taskId);
      if (latest !== undefined && latest.doneAt > moment) {
        latest.doneAt = moment;
      } else {
        const earns = moment >= task.pointsFrom;
        history.push({
          id: nextId('completion'),
          ownerId: room.ownerId,
          taskId,
          taskName: task.name,
          difficulty: task.difficulty,
          points: earns ? DIFFICULTY_POINTS[task.difficulty] : 0,
          earnedAt: earns ? moment : null,
          roomId: room.id,
          roomName: room.name,
          house: house === undefined ? null : { id: house.id, name: house.name },
          doneAt: moment,
          doneBy: personOf(user.id),
        });
        if (earns) {
          task.pointsFrom = pointsFromOf(task);
        }
      }
      task.lastDoneAt = moment;
      return structuredClone(task);
    },

    async getHistory(
      user: SharingUser,
      { cursor, limit = HISTORY_PAGE_SIZE }: { cursor?: Cursor | undefined; limit?: number } = {},
    ): Promise<{ items: HistoryEntry[]; next: Cursor | null }> {
      const ids = new Set<unknown>(accessibleHouses(user).map(({ id }) => id));
      const entries = history
        .filter((entry) => entry.ownerId === user.id || ids.has(entry.house?.id))
        .toSorted((a, b) => b.doneAt.localeCompare(a.doneAt) || b.id.localeCompare(a.id))
        .filter(
          ({ doneAt, id }) =>
            cursor === undefined ||
            doneAt < cursor.date.toISOString() ||
            (doneAt === cursor.date.toISOString() && id < cursor.id),
        );
      const items = entries.slice(0, limit);
      const last = items.at(-1);
      return {
        items: items.map(({ ownerId, taskId: _task, earnedAt: _earnedAt, ...entry }) =>
          Object.assign(entry, { canDelete: ownerId === user.id }),
        ),
        next:
          entries.length > limit && last !== undefined
            ? { date: new Date(last.doneAt), id: last.id }
            : null,
      };
    },

    async getHistoryDeletion(user: SharingUser, entryId: string): Promise<HistoryDeletion | null> {
      return planDeletion(user, entryId);
    },

    async deleteHistoryEntry(user: SharingUser, entryId: string): Promise<boolean> {
      const plan = planDeletion(user, entryId);
      if (plan === null) {
        return false;
      }
      const taskId = history.find(({ id }) => id === entryId)?.taskId;
      const task = rooms.flatMap(({ tasks }) => tasks).find(({ id }) => id === taskId);
      if (plan.task === 'REVERTED' && task !== undefined) {
        task.lastDoneAt = plan.lastDoneAt;
      }
      history = history.filter(({ id }) => id !== entryId);
      if (task !== undefined) {
        task.pointsFrom = pointsFromOf(task);
      }
      return true;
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
