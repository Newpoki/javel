import type { PrismaClient } from '@javel/shared-db';
import { isImageType } from '@javel/shared-utils';
import {
  CENTERED_IMAGE,
  nameRoom,
  rename,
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

import type { HouseImage, TidyRepository } from './repository.ts';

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
  lastDoneAt: true,
} as const;

function toTask(
  task: Names & {
    id: string;
    presetId: string | null;
    every: number;
    unit: FrequencyUnit;
    lastDoneAt: Date;
  },
): TidyTask {
  return {
    id: task.id,
    presetId: task.presetId,
    name: toName(task),
    frequency: { every: task.every, unit: task.unit },
    lastDoneAt: task.lastDoneAt.toISOString(),
  };
}

const oldestFirst: { createdAt?: 'asc'; id?: 'asc' }[] = [{ createdAt: 'asc' }, { id: 'asc' }];

const houseSelect = { id: true, name: true, imageId: true, imageX: true, imageY: true } as const;

function toHouse(house: {
  id: string;
  name: string;
  imageId: string | null;
  imageX: number;
  imageY: number;
}): TidyHouse {
  const { id, name, imageId, imageX, imageY } = house;
  return { id, name, imageId, imagePosition: { x: imageX, y: imageY } };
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
  roomTypes: { select: { id: true } },
} as const;

function toPreset(
  preset: Names & { id: string; every: number; unit: FrequencyUnit; roomTypes: { id: string }[] },
): TaskPreset {
  return {
    id: preset.id,
    name: toName(preset),
    frequency: { every: preset.every, unit: preset.unit },
    roomTypeIds: preset.roomTypes.map(({ id }) => id),
  };
}

/** What a preset stores, and the kinds of rooms it is linked to. */
const presetData = ({ name, frequency, roomTypeIds }: TaskPresetInput) => ({
  data: { ...toNames(name), ...frequency },
  roomTypes: roomTypeIds.map((id) => ({ id })),
});

/** The data of Tidy stored in PostgreSQL through Prisma. */
export function createPrismaTidyRepository(prisma: PrismaClient): TidyRepository {
  const findRoom = async (ownerId: string, roomId: string): Promise<TidyRoom | null> => {
    const room = await prisma.tidyRoom.findFirst({
      where: { id: roomId, ownerId },
      select: roomSelect,
    });
    return room === null ? null : toRoom(room);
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

    async listHouses(ownerId) {
      const houses = await prisma.tidyHouse.findMany({
        where: { ownerId },
        select: houseSelect,
        orderBy: oldestFirst,
      });
      return houses.map(toHouse);
    },

    async createHouse(ownerId, { name }) {
      return toHouse(
        await prisma.tidyHouse.create({ data: { ownerId, name }, select: houseSelect }),
      );
    },

    async updateHouse(ownerId, houseId, { name, imagePosition }) {
      return prisma.$transaction(async (tx) => {
        const [house] = await tx.tidyHouse.updateManyAndReturn({
          where: { id: houseId, ownerId },
          data: { name, ...(imagePosition !== undefined && toPosition(imagePosition)) },
          select: houseSelect,
        });
        if (house === undefined) {
          return null;
        }
        await tx.tidyCompletion.updateMany({ where: { houseId }, data: { houseName: name } });
        return toHouse(house);
      });
    },

    async getHouseImage(ownerId, houseId) {
      const house = await prisma.tidyHouse.findFirst({
        where: { id: houseId, ownerId },
        select: imageSelect,
      });
      return house === null ? null : toImage(house);
    },

    async setHouseImage(ownerId, houseId, image) {
      return prisma.$transaction(async (tx) => {
        const house = await tx.tidyHouse.findFirst({
          where: { id: houseId, ownerId },
          select: imageSelect,
        });
        if (house === null) {
          return null;
        }
        return {
          house: toHouse(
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

    async deleteHouse(ownerId, houseId) {
      return prisma.$transaction(async (tx) => {
        const house = await tx.tidyHouse.findFirst({
          where: { id: houseId, ownerId },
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

    async listRooms(ownerId) {
      const rooms = await prisma.tidyRoom.findMany({
        where: { ownerId },
        select: roomSelect,
        orderBy: oldestFirst,
      });
      return rooms.map(toRoom);
    },

    async createRoom(ownerId, body) {
      const { houseId } = body;
      if ((await prisma.tidyHouse.count({ where: { id: houseId, ownerId } })) === 0) {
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
          ownerId,
          houseId,
          roomTypeId: type.id,
          ...toNames(nameRoom(toRoomType(type), body)),
        },
        select: roomSelect,
      });
      return toRoom(room);
    },

    async renameRoom(ownerId, roomId, body) {
      return prisma.$transaction(async (tx) => {
        const room = await tx.tidyRoom.findFirst({
          where: { id: roomId, ownerId },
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

    async deleteRoom(ownerId, roomId) {
      // Tasks go with the room (cascade), while the history forgets its id only.
      const { count } = await prisma.tidyRoom.deleteMany({ where: { id: roomId, ownerId } });
      return count > 0;
    },

    async addTasks(ownerId, roomId, { tasks }) {
      const room = await findRoom(ownerId, roomId);
      if (room === null) {
        return null;
      }
      const taken = new Set(room.tasks.map(({ presetId }) => presetId));
      const frequencies = new Map(
        tasks
          .filter((task) => 'presetId' in task)
          .filter(({ presetId }) => !taken.has(presetId))
          .map(({ presetId, frequency }) => [presetId, frequency]),
      );
      const presets = await prisma.tidyTaskPreset.findMany({
        where: { id: { in: [...frequencies.keys()] } },
        select: presetSelect,
        orderBy: [{ position: 'asc' }, { id: 'asc' }],
      });
      const added = [
        ...presets.map(({ id, nameFr, nameEn, ...suggested }) => {
          const { every, unit } = frequencies.get(id) ?? suggested;
          return { presetId: id, nameFr, nameEn, every, unit };
        }),
        ...tasks
          .filter((task) => 'name' in task)
          .map(({ name, frequency: { every, unit } }) => ({
            presetId: null,
            nameFr: name,
            nameEn: name,
            every,
            unit,
          })),
      ];
      const now = Date.now();
      await prisma.tidyTask.createMany({
        data: added.map((task, index) =>
          Object.assign(task, {
            roomId,
            lastDoneAt: new Date(now),
            // A millisecond apart, to keep the order of the catalogue, then that of the user.
            createdAt: new Date(now + index),
          }),
        ),
      });
      return findRoom(ownerId, roomId);
    },

    async updateTask(ownerId, taskId, { roomId, frequency, ...typed }) {
      return prisma.$transaction(async (tx) => {
        const task = await tx.tidyTask.findFirst({
          where: { id: taskId, room: { ownerId } },
          select: { ...taskSelect, room: { select: { houseId: true } } },
        });
        if (task === null) {
          return null;
        }
        const room = await tx.tidyRoom.findFirst({
          where: { id: roomId, ownerId, houseId: task.room.houseId },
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
            data: { ...names, ...frequency, roomId },
            select: taskSelect,
          }),
        );
      });
    },

    async deleteTask(ownerId, taskId) {
      const { count } = await prisma.tidyTask.deleteMany({
        where: { id: taskId, room: { ownerId } },
      });
      return count > 0;
    },

    async completeTask(ownerId, taskId, doneAt) {
      return prisma.$transaction(async (tx) => {
        const task = await tx.tidyTask.findFirst({
          where: { id: taskId, room: { ownerId } },
          select: {
            ...taskSelect,
            room: {
              select: {
                id: true,
                nameFr: true,
                nameEn: true,
                house: { select: { id: true, name: true } },
              },
            },
          },
        });
        if (task === null) {
          return null;
        }
        const latest = await tx.tidyCompletion.findFirst({
          where: { taskId },
          orderBy: [{ doneAt: 'desc' }, { id: 'desc' }],
          select: { id: true, doneAt: true },
        });
        if (latest !== null && latest.doneAt > doneAt) {
          await tx.tidyCompletion.update({ where: { id: latest.id }, data: { doneAt } });
        } else {
          await tx.tidyCompletion.create({
            data: {
              ownerId,
              // Homes are not shared yet: whoever does a task owns it.
              doneById: ownerId,
              taskId,
              taskNameFr: task.nameFr,
              taskNameEn: task.nameEn,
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
          await tx.tidyTask.update({
            where: { id: taskId },
            data: { lastDoneAt: doneAt },
            select: taskSelect,
          }),
        );
      });
    },

    async getHistory(ownerId, { cursor, limit }) {
      const entries = await prisma.tidyCompletion.findMany({
        where: { ownerId },
        orderBy: [{ doneAt: 'desc' }, { id: 'desc' }],
        ...(cursor === undefined ? {} : { cursor: { id: cursor, ownerId }, skip: 1 }),
        take: limit + 1,
        include: { doneBy: { select: { id: true, name: true, image: true } } },
      });
      const items = entries.slice(0, limit);
      return {
        items: items.map((entry) => ({
          id: entry.id,
          taskName: { fr: entry.taskNameFr, en: entry.taskNameEn },
          roomId: entry.roomId,
          roomName: { fr: entry.roomNameFr, en: entry.roomNameEn },
          house: entry.houseName === null ? null : { id: entry.houseId, name: entry.houseName },
          doneAt: entry.doneAt.toISOString(),
          doneBy: entry.doneBy,
        })),
        nextCursor: entries.length > limit ? (items.at(-1)?.id ?? null) : null,
      };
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
