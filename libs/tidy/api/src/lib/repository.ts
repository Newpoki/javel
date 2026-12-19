import type {
  AddTasksBody,
  Catalog,
  CreateRoomBody,
  HistoryPage,
  RenameRoomBody,
  RoomType,
  RoomTypeInput,
  TaskPreset,
  TaskPresetInput,
  TidyRoom,
  TidyTask,
  UpdateTaskBody,
} from '@javel/tidy-utils';

export type HistoryOptions = {
  /** The last entry of the previous page. */
  cursor?: string | undefined;
  limit: number;
};

/** Why a kind of room was not deleted. */
export type RoomTypeRejection = 'ROOM_TYPE_NOT_FOUND' | 'ROOM_TYPE_IS_CUSTOM' | 'ROOM_TYPE_IN_USE';

/**
 * Storage of Tidy. The methods taking an `ownerId` only reach what belongs to this user, and
 * answer `null` or `false` for anything else, as if it did not exist.
 */
export type TidyRepository = {
  getCatalog(): Promise<Catalog>;

  listRooms(ownerId: string): Promise<TidyRoom[]>;
  /** Null when its type does not exist. */
  createRoom(ownerId: string, body: CreateRoomBody): Promise<TidyRoom | null>;
  renameRoom(ownerId: string, roomId: string, body: RenameRoomBody): Promise<TidyRoom | null>;
  /** Deletes the room and its tasks; their history stays. */
  deleteRoom(ownerId: string, roomId: string): Promise<boolean>;

  /** Adds tasks to a room, leaving out the presets it already has and unknown ones. */
  addTasks(ownerId: string, roomId: string, body: AddTasksBody): Promise<TidyRoom | null>;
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

  /** What was done in the home of a user, latest first. */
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
