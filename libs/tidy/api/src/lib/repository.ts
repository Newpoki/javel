import type { PageCursor } from '@javel/shared-api';
import type { ImageType } from '@javel/shared-utils/images';
import type { Audience, ShareRefusal, Sharing, SharingUser } from '@javel/shared-utils/sharing';
import type {
  AddTasksBody,
  Catalog,
  CreateRoomBody,
  HistoryDeletion,
  HistoryEntry,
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
  /** The entry, by when it was done, after which the page starts; it may be gone. */
  cursor?: PageCursor | undefined;
  limit: number;
};

export type HistorySlice = {
  items: HistoryEntry[];
  /** Where the next page starts; null on the last one. */
  next: PageCursor | null;
};

/** The image of a house; its file is in the storage of images. */
export type HouseImage = { id: string; contentType: ImageType };

/** A house, or something in it. */
export type Place =
  | { houseId: string }
  | { roomId: string }
  | { taskId: string }
  | { entryId: string };

/** Who can access a house. */
export type HouseAudience = Audience & { houseId: string };

/** Why a room was not created. */
export type RoomRejection = 'HOUSE_NOT_FOUND' | 'ROOM_TYPE_NOT_FOUND';

/** Why a kind of room was not deleted. */
export type RoomTypeRejection = 'ROOM_TYPE_NOT_FOUND' | 'ROOM_TYPE_IS_CUSTOM' | 'ROOM_TYPE_IN_USE';

/**
 * Storage of Tidy. The methods taking a user only reach the houses they own and, for those
 * marked "guests too", the houses shared with them; they answer `null` or `false` for anything
 * else, as if it did not exist.
 */
export type TidyRepository = {
  getCatalog(): Promise<Catalog>;

  /** Guests too. Those that the user placed, in their order, then the others, oldest first. */
  listHouses(user: SharingUser): Promise<TidyHouse[]>;
  /** Guests too. Orders the houses for the user only, leaving out those they cannot reach. */
  reorderHouses(user: SharingUser, houseIds: readonly string[]): Promise<void>;
  createHouse(user: SharingUser, body: HouseBody): Promise<TidyHouse>;
  updateHouse(user: SharingUser, houseId: string, body: UpdateHouseBody): Promise<TidyHouse | null>;
  /** Guests too. */
  getHouseImage(user: SharingUser, houseId: string): Promise<HouseImage | null>;
  /** Replaces the image, or takes it away; gives the one before, whose file can go. */
  setHouseImage(
    user: SharingUser,
    houseId: string,
    image: (HouseImage & { position: ImagePosition }) | null,
  ): Promise<{ house: TidyHouse; previous: HouseImage | null } | null>;
  /**
   * Deletes the house with its rooms and their tasks; their history stays. Gives its image,
   * whose file can go.
   */
  deleteHouse(user: SharingUser, houseId: string): Promise<{ image: HouseImage | null } | null>;

  /** Guests too. Who can access a house, as the user may know it. */
  getHouseSharing(user: SharingUser, houseId: string): Promise<Sharing | null>;
  /** Shares a house with `emails`, besides those it already is shared with. */
  shareHouse(
    user: SharingUser,
    houseId: string,
    emails: readonly string[],
  ): Promise<Sharing | ShareRefusal | null>;
  /** Stops sharing a house with a person; null when the share does not exist. */
  removeHouseShare(user: SharingUser, houseId: string, shareId: string): Promise<Sharing | null>;
  /** Takes the user out of a house shared with them; false when it is not. */
  leaveHouse(user: SharingUser, houseId: string): Promise<boolean>;
  /** Who can access the house of `place`, whoever asks; null when it does not exist. */
  getAudience(place: Place): Promise<HouseAudience | null>;

  /** Guests too. The rooms of every house. */
  listRooms(user: SharingUser): Promise<TidyRoom[]>;
  createRoom(user: SharingUser, body: CreateRoomBody): Promise<TidyRoom | RoomRejection>;
  renameRoom(user: SharingUser, roomId: string, body: RenameRoomBody): Promise<TidyRoom | null>;
  /** Deletes the room and its tasks; their history stays. */
  deleteRoom(user: SharingUser, roomId: string): Promise<boolean>;

  /** Adds tasks to a room, leaving out the presets it already has and unknown ones. */
  addTasks(user: SharingUser, roomId: string, body: AddTasksBody): Promise<TidyRoom | null>;
  /** Refuses the rooms of other houses. */
  updateTask(
    user: SharingUser,
    taskId: string,
    body: UpdateTaskBody,
  ): Promise<TidyTask | 'ROOM_NOT_FOUND' | null>;
  deleteTask(user: SharingUser, taskId: string): Promise<boolean>;
  /**
   * Guests too. Makes `doneAt` the last cleaning of a task, done by the user. It adds to the history, unless it is before the
   * latest one recorded, whose date it corrects: that one keeps its author and its points. Points
   * are earned from `pointsFrom` only.
   */
  completeTask(user: SharingUser, taskId: string, doneAt: Date): Promise<TidyTask | null>;

  /**
   * Guests too. What anybody did in the houses of a user, latest first; owners keep what was
   * done in those they deleted.
   */
  getHistory(user: SharingUser, options: HistoryOptions): Promise<HistorySlice>;
  /** What deleting an entry of the history would do to its task. */
  getHistoryDeletion(user: SharingUser, entryId: string): Promise<HistoryDeletion | null>;
  /** Deletes an entry of the history, putting its task back as it was before. */
  deleteHistoryEntry(user: SharingUser, entryId: string): Promise<boolean>;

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
