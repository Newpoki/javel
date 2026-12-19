import type { ImageType } from '@javel/shared-utils';
import type {
  AddTasksBody,
  Catalog,
  CreateRoomBody,
  HistoryPage,
  HouseBody,
  ImagePosition,
  RenameRoomBody,
  RoomType,
  RoomTypeInput,
  TaskPreset,
  TaskPresetInput,
  TidyHouse,
  TidyRoom,
  TidyTask,
  UpdateHouseBody,
  UpdateTaskBody,
} from '@javel/tidy-utils';

export type HistoryOptions = {
  /** The last entry of the previous page. */
  cursor?: string | undefined;
  limit: number;
};

/** The image of a house; its file is in the storage of images. */
export type HouseImage = { id: string; contentType: ImageType };

/** Why a room was not created. */
export type RoomRejection = 'HOUSE_NOT_FOUND' | 'ROOM_TYPE_NOT_FOUND';

/** Why a kind of room was not deleted. */
export type RoomTypeRejection = 'ROOM_TYPE_NOT_FOUND' | 'ROOM_TYPE_IS_CUSTOM' | 'ROOM_TYPE_IN_USE';

/**
 * Storage of Tidy. The methods taking an `ownerId` only reach what belongs to this user, and
 * answer `null` or `false` for anything else, as if it did not exist.
 */
export type TidyRepository = {
  getCatalog(): Promise<Catalog>;

  listHouses(ownerId: string): Promise<TidyHouse[]>;
  createHouse(ownerId: string, body: HouseBody): Promise<TidyHouse>;
  updateHouse(ownerId: string, houseId: string, body: UpdateHouseBody): Promise<TidyHouse | null>;
  getHouseImage(ownerId: string, houseId: string): Promise<HouseImage | null>;
  /** Replaces the image, or takes it away; gives the one before, whose file can go. */
  setHouseImage(
    ownerId: string,
    houseId: string,
    image: (HouseImage & { position: ImagePosition }) | null,
  ): Promise<{ house: TidyHouse; previous: HouseImage | null } | null>;
  /**
   * Deletes the house with its rooms and their tasks; their history stays. Gives its image,
   * whose file can go.
   */
  deleteHouse(ownerId: string, houseId: string): Promise<{ image: HouseImage | null } | null>;

  /** The rooms of every house. */
  listRooms(ownerId: string): Promise<TidyRoom[]>;
  createRoom(ownerId: string, body: CreateRoomBody): Promise<TidyRoom | RoomRejection>;
  renameRoom(ownerId: string, roomId: string, body: RenameRoomBody): Promise<TidyRoom | null>;
  /** Deletes the room and its tasks; their history stays. */
  deleteRoom(ownerId: string, roomId: string): Promise<boolean>;

  /** Adds tasks to a room, leaving out the presets it already has and unknown ones. */
  addTasks(ownerId: string, roomId: string, body: AddTasksBody): Promise<TidyRoom | null>;
  /** Refuses the rooms of other houses. */
  updateTask(
    ownerId: string,
    taskId: string,
    body: UpdateTaskBody,
  ): Promise<TidyTask | 'ROOM_NOT_FOUND' | null>;
  deleteTask(ownerId: string, taskId: string): Promise<boolean>;
  /**
   * Makes `doneAt` the last cleaning of a task. It adds to the history, unless it is before the
   * latest one recorded, which it corrects.
   */
  completeTask(ownerId: string, taskId: string, doneAt: Date): Promise<TidyTask | null>;

  /** What was done in the houses of a user, latest first. */
  getHistory(ownerId: string, options: HistoryOptions): Promise<HistoryPage>;

  createRoomType(input: RoomTypeInput): Promise<RoomType>;
  updateRoomType(id: string, input: RoomTypeInput): Promise<RoomType | null>;
  /** Null once deleted. Refused when it would leave a task without any kind of room. */
  deleteRoomType(id: string): Promise<RoomTypeRejection | null>;
  createTaskPreset(input: TaskPresetInput): Promise<TaskPreset | 'ROOM_TYPE_NOT_FOUND'>;
  updateTaskPreset(
    id: string,
    input: TaskPresetInput,
  ): Promise<TaskPreset | 'ROOM_TYPE_NOT_FOUND' | null>;
  deleteTaskPreset(id: string): Promise<boolean>;
};
