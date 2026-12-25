import type { PrismaClient } from '@javel/shared-db';
import { isImageType } from '@javel/shared-utils/images';
import {
  presentSharing,
  roleOf,
  SHARE_MAX_MEMBERS,
  type Sharing,
  type SharingUser,
} from '@javel/shared-utils/sharing';
import {
  CENTERED_IMAGE,
  DIFFICULTY_POINTS,
  nameRoom,
  pointsAgainAt,
  rename,
  type Difficulty,
  type FrequencyUnit,
  type LocalizedName,
  type RoomType,
  type TaskPreset,
  type TaskPresetInput,
  type ImagePosition,
  type TidyHouse,
  type TidyRoom,
  type TidyTask,
} from '@javel/tidy-utils';

import type { HouseImage, Place, TidyRepository } from './repository.ts';

/** Houses a user can access: their own and those shared with their email. */
function accessibleBy({ id, email }: SharingUser) {
  return {
    OR: [{ ownerId: id }, ...(email === null ? [] : [{ shares: { some: { email } } }])],
  };
}

/** What a user can change: their houses, and the rooms of these. */
function ownedBy({ id }: SharingUser) {
  return { ownerId: id };
}

const personSelect = { id: true, name: true, image: true } as const;

type Names = { nameFr: string; nameEn: string };

const toName = ({ nameFr, nameEn }: Names): LocalizedName => ({ fr: nameFr, en: nameEn });
const toNames = ({ fr, en }: LocalizedName): Names => ({ nameFr: fr, nameEn: en });

const taskSelect = {
  id: true,
  presetId: true,
  nameFr: true,
  nameEn: true,
  every: true,
  unit: true,
  difficulty: true,
  lastDoneAt: true,
  createdAt: true,
  /** The last one that earned points. */
  completions: {
    where: { earnedAt: { not: null } },
    orderBy: { earnedAt: 'desc' },
    take: 1,
    select: { earnedAt: true },
  },
} as const;

function toTask(
  task: Names & {
    id: string;
    presetId: string | null;
    every: number;
    unit: FrequencyUnit;
    difficulty: Difficulty;
    lastDoneAt: Date;
    createdAt: Date;
    completions: { earnedAt: Date | null }[];
  },
): TidyTask {
  const frequency = { every: task.every, unit: task.unit };
  const earnedAt = task.completions[0]?.earnedAt ?? null;
  // Nothing done before the task was added earns points.
  const pointsFrom = earnedAt === null ? task.createdAt : pointsAgainAt(earnedAt, frequency);
  return {
    id: task.id,
    presetId: task.presetId,
    name: toName(task),
    frequency,
    difficulty: task.difficulty,
    lastDoneAt: task.lastDoneAt.toISOString(),
    pointsFrom: pointsFrom.toISOString(),
  };
}

const oldestFirst: { createdAt?: 'asc'; id?: 'asc' }[] = [{ createdAt: 'asc' }, { id: 'asc' }];

/** Where the user placed a house, those never placed coming last. */
const placeOf = ({ positions }: { positions: { position: number }[] }) =>
  positions[0]?.position ?? Number.MAX_SAFE_INTEGER;

const houseSelect = {
  id: true,
  ownerId: true,
  name: true,
  imageId: true,
  imageX: true,
  imageY: true,
  // One is enough to tell that it is shared.
  shares: { select: { id: true }, take: 1 },
} as const;

type HouseRow = {
  id: string;
  ownerId: string;
  name: string;
  imageId: string | null;
  imageX: number;
  imageY: number;
  shares: { id: string }[];
};

/** A house, as `user` reaches it. */
function toHouse(user: SharingUser, house: HouseRow): TidyHouse {
  const { id, name, imageId, imageX, imageY } = house;
  return {
    id,
    name,
    imageId,
    imagePosition: { x: imageX, y: imageY },
    role: roleOf(user, house.ownerId),
    shared: house.shares.length > 0,
  };
}

const toPosition = ({ x, y }: ImagePosition) => ({ imageX: x, imageY: y });

const imageSelect = { imageId: true, imageType: true } as const;

function toImage(house: { imageId: string | null; imageType: string | null }): HouseImage | null {
  const { imageId, imageType } = house;
  if (imageId === null) {
    return null;
  }
  if (imageType === null || !isImageType(imageType)) {
    throw new Error(`Unexpected type of image ${imageId}: ${String(imageType)}`);
  }
  return { id: imageId, contentType: imageType };
}

const roomSelect = {
  id: true,
  houseId: true,
  roomTypeId: true,
  nameFr: true,
  nameEn: true,
  tasks: { select: taskSelect, orderBy: oldestFirst },
} as const;

function toRoom(
  room: Names & {
    id: string;
    houseId: string;
    roomTypeId: string | null;
    tasks: Parameters<typeof toTask>[0][];
  },
): TidyRoom {
  return {
    id: room.id,
    houseId: room.houseId,
    roomTypeId: room.roomTypeId,
    name: toName(room),
    tasks: room.tasks.map(toTask),
  };
}

const roomTypeSelect = { id: true, nameFr: true, nameEn: true, isCustom: true } as const;

const toRoomType = ({ id, isCustom, ...names }: Names & { id: string; isCustom: boolean }) =>
  ({ id, name: toName(names), isCustom }) satisfies RoomType;

const presetSelect = {
  id: true,
  nameFr: true,
  nameEn: true,
  every: true,
  unit: true,
  difficulty: true,
  roomTypes: { select: { id: true } },
} as const;

function toPreset(
  preset: Names & {
    id: string;
    every: number;
    unit: FrequencyUnit;
    difficulty: Difficulty;
    roomTypes: { id: string }[];
  },
): TaskPreset {
  return {
    id: preset.id,
    name: toName(preset),
    frequency: { every: preset.every, unit: preset.unit },
    difficulty: preset.difficulty,
    roomTypeIds: preset.roomTypes.map(({ id }) => id),
  };
}

/** What a preset stores, and the kinds of rooms it is linked to. */
const presetData = ({ name, frequency, difficulty, roomTypeIds }: TaskPresetInput) => ({
  data: { ...toNames(name), ...frequency, difficulty },
  roomTypes: roomTypeIds.map((id) => ({ id })),
});

/** The house of a place, whoever it belongs to. */
function houseOf(place: Place) {
  if ('houseId' in place) {
    return { id: place.houseId };
  }
  if ('entryId' in place) {
    return { completions: { some: { id: place.entryId } } };
  }
  const room = 'roomId' in place ? { id: place.roomId } : { tasks: { some: { id: place.taskId } } };
  return { rooms: { some: room } };
}

type HistoryReader = Pick<PrismaClient, 'tidyCompletion'>;

/** What deleting an entry of the history of `user` does to its task, which comes with it. */
async function planDeletion(prisma: HistoryReader, user: SharingUser, entryId: string) {
  const entry = await prisma.tidyCompletion.findFirst({
    where: { id: entryId, ...ownedBy(user) },
    select: { taskId: true, task: { select: { createdAt: true } } },
  });
  if (entry === null) {
    return null;
  }
  const { taskId, task } = entry;
  if (taskId === null || task === null) {
    return { taskId: null, lastDoneAt: null };
  }
  const [latest, previous] = await prisma.tidyCompletion.findMany({
    where: { taskId },
    orderBy: [{ doneAt: 'desc' }, { id: 'desc' }],
    take: 2,
    select: { id: true, doneAt: true },
  });
  return {
    taskId,
    lastDoneAt: latest?.id === entryId ? (previous?.doneAt ?? task.createdAt) : null,
  };
}

/** The data of Tidy stored in PostgreSQL through Prisma. */
export function createPrismaTidyRepository(prisma: PrismaClient): TidyRepository {
  const findRoom = async (user: SharingUser, roomId: string): Promise<TidyRoom | null> => {
    const room = await prisma.tidyRoom.findFirst({
      where: { id: roomId, ...ownedBy(user) },
      select: roomSelect,
    });
    return room === null ? null : toRoom(room);
  };

  const sharingOf = async (user: SharingUser, houseId: string): Promise<Sharing | null> => {
    const house = await prisma.tidyHouse.findFirst({
      where: { id: houseId, ...accessibleBy(user) },
      select: {
        owner: { select: personSelect },
        shares: {
          select: { id: true, email: true },
          orderBy: oldestFirst,
        },
      },
    });
    if (house === null) {
      return null;
    }
    const { owner, shares } = house;
    const people = await prisma.user.findMany({
      where: { email: { in: shares.map(({ email }) => email) }, emailVerified: true },
      select: { ...personSelect, email: true },
    });
    return { owner, ...presentSharing({ user, ownerId: owner.id, shares, people }) };
  };

  const roomTypesExist = async ({ roomTypeIds }: TaskPresetInput): Promise<boolean> => {
    const ids = [...new Set(roomTypeIds)];
    return (await prisma.tidyRoomType.count({ where: { id: { in: ids } } })) === ids.length;
  };

  return {
    async getCatalog() {
      const [roomTypes, taskPresets] = await Promise.all([
        prisma.tidyRoomType.findMany({
          select: roomTypeSelect,
          orderBy: [{ isCustom: 'asc' }, { position: 'asc' }, { id: 'asc' }],
        }),
        prisma.tidyTaskPreset.findMany({
          select: presetSelect,
          orderBy: [{ position: 'asc' }, { id: 'asc' }],
        }),
      ]);
      return { roomTypes: roomTypes.map(toRoomType), taskPresets: taskPresets.map(toPreset) };
    },

    async listHouses(user) {
      const houses = await prisma.tidyHouse.findMany({
        where: accessibleBy(user),
        select: {
          ...houseSelect,
          positions: { where: { userId: user.id }, select: { position: true } },
        },
        orderBy: oldestFirst,
      });
      return houses
        .toSorted((a, b) => placeOf(a) - placeOf(b))
        .map((house) => toHouse(user, house));
    },

    async reorderHouses(user, houseIds) {
      await prisma.$transaction(async (tx) => {
        const reached = await tx.tidyHouse.findMany({
          where: { id: { in: [...houseIds] }, ...accessibleBy(user) },
          select: { id: true },
        });
        const reachedIds = new Set(reached.map(({ id }) => id));
        await tx.tidyHousePosition.deleteMany({ where: { userId: user.id } });
        await tx.tidyHousePosition.createMany({
          data: houseIds
            .filter((id) => reachedIds.has(id))
            .map((houseId, position) => ({ houseId, userId: user.id, position })),
          // The same person may be saving from another device.
          skipDuplicates: true,
        });
      });
    },

    async createHouse(user, { name }) {
      return toHouse(
        user,
        await prisma.tidyHouse.create({ data: { ownerId: user.id, name }, select: houseSelect }),
      );
    },

    async updateHouse(user, houseId, { name, imagePosition }) {
      return prisma.$transaction(async (tx) => {
        const { count } = await tx.tidyHouse.updateMany({
          where: { id: houseId, ...ownedBy(user) },
          data: { name, ...(imagePosition !== undefined && toPosition(imagePosition)) },
        });
        if (count === 0) {
          return null;
        }
        await tx.tidyCompletion.updateMany({ where: { houseId }, data: { houseName: name } });
        return toHouse(
          user,
          await tx.tidyHouse.findUniqueOrThrow({ where: { id: houseId }, select: houseSelect }),
        );
      });
    },

    async getHouseImage(user, houseId) {
      const house = await prisma.tidyHouse.findFirst({
        where: { id: houseId, ...accessibleBy(user) },
        select: imageSelect,
      });
      return house === null ? null : toImage(house);
    },

    async setHouseImage(user, houseId, image) {
      return prisma.$transaction(async (tx) => {
        const house = await tx.tidyHouse.findFirst({
          where: { id: houseId, ...ownedBy(user) },
          select: imageSelect,
        });
        if (house === null) {
          return null;
        }
        return {
          house: toHouse(
            user,
            await tx.tidyHouse.update({
              where: { id: houseId },
              data: {
                imageId: image?.id ?? null,
                imageType: image?.contentType ?? null,
                ...toPosition(image?.position ?? CENTERED_IMAGE),
              },
              select: houseSelect,
            }),
          ),
          previous: toImage(house),
        };
      });
    },

    async deleteHouse(user, houseId) {
      return prisma.$transaction(async (tx) => {
        const house = await tx.tidyHouse.findFirst({
          where: { id: houseId, ...ownedBy(user) },
          select: imageSelect,
        });
        if (house === null) {
          return null;
        }
        // Rooms and tasks go with the house (cascade), while the history forgets their ids only.
        await tx.tidyHouse.delete({ where: { id: houseId } });
        return { image: toImage(house) };
      });
    },

    getHouseSharing: sharingOf,

    async shareHouse(user, houseId, emails) {
      const outcome = await prisma.$transaction(async (tx) => {
        const house = await tx.tidyHouse.findFirst({
          where: { id: houseId, ...ownedBy(user) },
          select: { owner: { select: { email: true } }, shares: { select: { email: true } } },
        });
        if (house === null) {
          return 'NOT_FOUND';
        }
        if (emails.includes(house.owner.email.toLowerCase())) {
          return 'OWN_EMAIL';
        }
        const all = new Set([...house.shares.map(({ email }) => email), ...emails]);
        if (all.size > SHARE_MAX_MEMBERS) {
          return 'TOO_MANY_MEMBERS';
        }
        await tx.tidyHouseShare.createMany({
          data: emails.map((email) => ({ houseId, email })),
          skipDuplicates: true,
        });
        return 'SHARED';
      });
      if (outcome === 'OWN_EMAIL' || outcome === 'TOO_MANY_MEMBERS') {
        return outcome;
      }
      return outcome === 'NOT_FOUND' ? null : sharingOf(user, houseId);
    },

    async removeHouseShare(user, houseId, shareId) {
      const { count } = await prisma.tidyHouseShare.deleteMany({
        where: { id: shareId, houseId, house: ownedBy(user) },
      });
      return count === 0 ? null : sharingOf(user, houseId);
    },

    async leaveHouse({ email }, houseId) {
      if (email === null) {
        return false;
      }
      const { count } = await prisma.tidyHouseShare.deleteMany({ where: { houseId, email } });
      return count > 0;
    },

    async getAudience(place) {
      const house = await prisma.tidyHouse.findFirst({
        where: houseOf(place),
        select: { id: true, ownerId: true, shares: { select: { email: true } } },
      });
      return house === null
        ? null
        : {
            houseId: house.id,
            ownerId: house.ownerId,
            emails: house.shares.map(({ email }) => email),
          };
    },

    async listRooms(user) {
      const rooms = await prisma.tidyRoom.findMany({
        where: { house: accessibleBy(user) },
        select: roomSelect,
        orderBy: oldestFirst,
      });
      return rooms.map(toRoom);
    },

    async createRoom(user, body) {
      const { houseId } = body;
      if ((await prisma.tidyHouse.count({ where: { id: houseId, ...ownedBy(user) } })) === 0) {
        return 'HOUSE_NOT_FOUND';
      }
      const type = await prisma.tidyRoomType.findUnique({
        where: { id: body.roomTypeId },
        select: roomTypeSelect,
      });
      if (type === null) {
        return 'ROOM_TYPE_NOT_FOUND';
      }
      const room = await prisma.tidyRoom.create({
        data: {
          ownerId: user.id,
          houseId,
          roomTypeId: type.id,
          ...toNames(nameRoom(toRoomType(type), body)),
        },
        select: roomSelect,
      });
      return toRoom(room);
    },

    async renameRoom(user, roomId, body) {
      return prisma.$transaction(async (tx) => {
        const room = await tx.tidyRoom.findFirst({
          where: { id: roomId, ...ownedBy(user) },
          select: { nameFr: true, nameEn: true },
        });
        if (room === null) {
          return null;
        }
        const names = toNames(rename(toName(room), body));
        await tx.tidyCompletion.updateMany({
          where: { roomId },
          data: { roomNameFr: names.nameFr, roomNameEn: names.nameEn },
        });
        return toRoom(
          await tx.tidyRoom.update({ where: { id: roomId }, data: names, select: roomSelect }),
        );
      });
    },

    async deleteRoom(user, roomId) {
      // Tasks go with the room (cascade), while the history forgets its id only.
      const { count } = await prisma.tidyRoom.deleteMany({
        where: { id: roomId, ...ownedBy(user) },
      });
      return count > 0;
    },

    async addTasks(user, roomId, { tasks }) {
      const room = await findRoom(user, roomId);
      if (room === null) {
        return null;
      }
      const taken = new Set(room.tasks.map(({ presetId }) => presetId));
      const chosen = new Map(
        tasks
          .filter((task) => 'presetId' in task)
          .filter(({ presetId }) => !taken.has(presetId))
          .map(({ presetId, frequency, difficulty }) => [presetId, { ...frequency, difficulty }]),
      );
      const presets = await prisma.tidyTaskPreset.findMany({
        where: { id: { in: [...chosen.keys()] } },
        select: presetSelect,
        orderBy: [{ position: 'asc' }, { id: 'asc' }],
      });
      const added = [
        ...presets.map(({ id, nameFr, nameEn, ...suggested }) => {
          const { every, unit, difficulty } = chosen.get(id) ?? suggested;
          return { presetId: id, nameFr, nameEn, every, unit, difficulty };
        }),
        ...tasks
          .filter((task) => 'name' in task)
          .map(({ name, frequency: { every, unit }, difficulty }) => ({
            presetId: null,
            nameFr: name,
            nameEn: name,
            every,
            unit,
            difficulty,
          })),
      ];
      const now = Date.now();
      await prisma.tidyTask.createMany({
        data: added.map((task, index) =>
          Object.assign(task, {
            roomId,
            lastDoneAt: new Date(now),
            // A millisecond apart, to keep the order of the catalogue, then that of the user.
            // Never later than now: they can earn points at once.
            createdAt: new Date(now - added.length + 1 + index),
          }),
        ),
      });
      return findRoom(user, roomId);
    },

    async updateTask(user, taskId, { roomId, frequency, difficulty, ...typed }) {
      return prisma.$transaction(async (tx) => {
        const task = await tx.tidyTask.findFirst({
          where: { id: taskId, room: ownedBy(user) },
          select: { ...taskSelect, room: { select: { houseId: true } } },
        });
        if (task === null) {
          return null;
        }
        const room = await tx.tidyRoom.findFirst({
          where: { id: roomId, ...ownedBy(user), houseId: task.room.houseId },
          select: { id: true },
        });
        if (room === null) {
          return 'ROOM_NOT_FOUND';
        }
        const names = toNames(rename(toName(task), typed));
        await tx.tidyCompletion.updateMany({
          where: { taskId },
          data: { taskNameFr: names.nameFr, taskNameEn: names.nameEn },
        });
        return toTask(
          await tx.tidyTask.update({
            where: { id: taskId },
            data: { ...names, ...frequency, difficulty, roomId },
            select: taskSelect,
          }),
        );
      });
    },

    async deleteTask(user, taskId) {
      const { count } = await prisma.tidyTask.deleteMany({
        where: { id: taskId, room: ownedBy(user) },
      });
      return count > 0;
    },

    async completeTask(user, taskId, doneAt) {
      return prisma.$transaction(async (tx) => {
        // First, as it locks the task: done twice at the same time, it earns points once.
        const { count } = await tx.tidyTask.updateMany({
          where: { id: taskId, room: { house: accessibleBy(user) } },
          data: { lastDoneAt: doneAt },
        });
        if (count === 0) {
          return null;
        }
        const task = await tx.tidyTask.findUniqueOrThrow({
          where: { id: taskId },
          select: {
            ...taskSelect,
            room: {
              select: {
                id: true,
                nameFr: true,
                nameEn: true,
                house: { select: { id: true, name: true, ownerId: true } },
              },
            },
          },
        });
        const latest = await tx.tidyCompletion.findFirst({
          where: { taskId },
          orderBy: [{ doneAt: 'desc' }, { id: 'desc' }],
          select: { id: true, doneAt: true },
        });
        if (latest !== null && latest.doneAt > doneAt) {
          await tx.tidyCompletion.update({
            where: { id: latest.id },
            data: { doneAt },
          });
        } else {
          const earns = doneAt >= new Date(toTask(task).pointsFrom);
          await tx.tidyCompletion.create({
            data: {
              ownerId: task.room.house.ownerId,
              doneById: user.id,
              taskId,
              taskNameFr: task.nameFr,
              taskNameEn: task.nameEn,
              difficulty: task.difficulty,
              points: earns ? DIFFICULTY_POINTS[task.difficulty] : 0,
              earnedAt: earns ? doneAt : null,
              roomId: task.room.id,
              roomNameFr: task.room.nameFr,
              roomNameEn: task.room.nameEn,
              houseId: task.room.house.id,
              houseName: task.room.house.name,
              doneAt,
            },
          });
        }
        return toTask(
          await tx.tidyTask.findUniqueOrThrow({ where: { id: taskId }, select: taskSelect }),
        );
      });
    },

    async getHistory(user, { cursor, limit }) {
      const shared = await prisma.tidyHouse.findMany({
        where: { ...accessibleBy(user), ownerId: { not: user.id } },
        select: { id: true },
      });
      const entries = await prisma.tidyCompletion.findMany({
        where: {
          AND: [
            { OR: [{ ownerId: user.id }, { houseId: { in: shared.map(({ id }) => id) } }] },
            cursor === undefined
              ? {}
              : {
                  OR: [
                    { doneAt: { lt: cursor.date } },
                    { doneAt: cursor.date, id: { lt: cursor.id } },
                  ],
                },
          ],
        },
        orderBy: [{ doneAt: 'desc' }, { id: 'desc' }],
        take: limit + 1,
        include: { doneBy: { select: personSelect } },
      });
      const items = entries.slice(0, limit);
      const last = items.at(-1);
      return {
        items: items.map((entry) => ({
          id: entry.id,
          taskName: { fr: entry.taskNameFr, en: entry.taskNameEn },
          difficulty: entry.difficulty,
          points: entry.points,
          roomId: entry.roomId,
          roomName: { fr: entry.roomNameFr, en: entry.roomNameEn },
          house: entry.houseName === null ? null : { id: entry.houseId, name: entry.houseName },
          doneAt: entry.doneAt.toISOString(),
          doneBy: entry.doneBy,
          canDelete: entry.ownerId === user.id,
        })),
        next:
          entries.length > limit && last !== undefined ? { date: last.doneAt, id: last.id } : null,
      };
    },

    async getHistoryDeletion(user, entryId) {
      const plan = await planDeletion(prisma, user, entryId);
      if (plan === null) {
        return null;
      }
      if (plan.taskId === null) {
        return { task: 'GONE' };
      }
      return plan.lastDoneAt === null
        ? { task: 'UNCHANGED' }
        : { task: 'REVERTED', lastDoneAt: plan.lastDoneAt.toISOString() };
    },

    async deleteHistoryEntry(user, entryId) {
      return prisma.$transaction(async (tx) => {
        const plan = await planDeletion(tx, user, entryId);
        if (plan === null) {
          return false;
        }
        const { taskId, lastDoneAt } = plan;
        await tx.tidyCompletion.delete({ where: { id: entryId } });
        if (taskId !== null && lastDoneAt !== null) {
          await tx.tidyTask.update({ where: { id: taskId }, data: { lastDoneAt } });
        }
        return true;
      });
    },

    async createRoomType({ name }) {
      const last = await prisma.tidyRoomType.aggregate({ _max: { position: true } });
      const type = await prisma.tidyRoomType.create({
        // oxlint-disable-next-line no-underscore-dangle -- name given by Prisma.
        data: { ...toNames(name), position: (last._max.position ?? 0) + 1 },
        select: roomTypeSelect,
      });
      return toRoomType(type);
    },

    async updateRoomType(id, { name }) {
      const [type] = await prisma.tidyRoomType.updateManyAndReturn({
        where: { id },
        data: toNames(name),
        select: roomTypeSelect,
      });
      return type === undefined ? null : toRoomType(type);
    },

    async deleteRoomType(id) {
      return prisma.$transaction(async (tx) => {
        const type = await tx.tidyRoomType.findUnique({
          where: { id },
          select: { isCustom: true },
        });
        if (type === null) {
          return 'ROOM_TYPE_NOT_FOUND';
        }
        if (type.isCustom) {
          return 'ROOM_TYPE_IS_CUSTOM';
        }
        const onlyHere = await tx.tidyTaskPreset.count({
          where: { roomTypes: { some: { id }, every: { id } } },
        });
        if (onlyHere > 0) {
          return 'ROOM_TYPE_IN_USE';
        }
        await tx.tidyRoomType.delete({ where: { id } });
        return null;
      });
    },

    async createTaskPreset(input) {
      if (!(await roomTypesExist(input))) {
        return 'ROOM_TYPE_NOT_FOUND';
      }
      const { data, roomTypes } = presetData(input);
      const last = await prisma.tidyTaskPreset.aggregate({ _max: { position: true } });
      const preset = await prisma.tidyTaskPreset.create({
        data: {
          ...data,
          // oxlint-disable-next-line no-underscore-dangle -- name given by Prisma.
          position: (last._max.position ?? 0) + 1,
          roomTypes: { connect: roomTypes },
        },
        select: presetSelect,
      });
      return toPreset(preset);
    },

    async updateTaskPreset(id, input) {
      if ((await prisma.tidyTaskPreset.count({ where: { id } })) === 0) {
        return null;
      }
      if (!(await roomTypesExist(input))) {
        return 'ROOM_TYPE_NOT_FOUND';
      }
      const { data, roomTypes } = presetData(input);
      const preset = await prisma.tidyTaskPreset.update({
        where: { id },
        data: { ...data, roomTypes: { set: roomTypes } },
        select: presetSelect,
      });
      return toPreset(preset);
    },

    async deleteTaskPreset(id) {
      const { count } = await prisma.tidyTaskPreset.deleteMany({ where: { id } });
      return count > 0;
    },
  };
}
