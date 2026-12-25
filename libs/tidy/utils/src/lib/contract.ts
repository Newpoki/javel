import { orderedIdsSchema } from '@javel/shared-utils/order';
import { personSchema, shareAccessSchema } from '@javel/shared-utils/sharing';
import { z } from 'zod';

/** Contract of the Tidy API, shared by the server and the web application. */

export const TIDY_NAME_MAX_LENGTH = 60;
/** Shorter than the other names, to fit on the cards of a phone. */
export const CUSTOM_TASK_NAME_MAX_LENGTH = 40;
export const FREQUENCY_MAX = 999;
export const HISTORY_PAGE_SIZE = 100;
export const FREQUENCY_UNITS = ['HOUR', 'DAY', 'WEEK', 'MONTH', 'YEAR'] as const;
export const TIDY_LOCALES = ['fr', 'en'] as const;

export const tidyNameSchema = z.string().trim().min(1).max(TIDY_NAME_MAX_LENGTH);

/** A name in every language of the application. */
const localizedNameSchema = z.object({ fr: z.string(), en: z.string() });
export type LocalizedName = z.infer<typeof localizedNameSchema>;

export const frequencyUnitSchema = z.enum(FREQUENCY_UNITS);
export type FrequencyUnit = z.infer<typeof frequencyUnitSchema>;

/** How often to do a task: every `every` `unit`. */
export const frequencySchema = z.object({
  every: z.number().int().min(1).max(FREQUENCY_MAX),
  unit: frequencyUnitSchema,
});
export type Frequency = z.infer<typeof frequencySchema>;

/** From the easiest to the hardest. */
export const DIFFICULTIES = ['EASY', 'MEDIUM', 'HARD'] as const;
export const difficultySchema = z.enum(DIFFICULTIES);
export type Difficulty = z.infer<typeof difficultySchema>;

export const DEFAULT_DIFFICULTY: Difficulty = 'MEDIUM';

/** The points earned when a task is done, unless it is too early for them. */
export const DIFFICULTY_POINTS = {
  EASY: 1,
  MEDIUM: 2,
  HARD: 3,
} as const satisfies Record<Difficulty, number>;

/** A kind of room, chosen when adding one. */
export const roomTypeSchema = z.object({
  id: z.string(),
  name: localizedNameSchema,
  /** The room its user names; it is always in the catalogue. */
  isCustom: z.boolean(),
});
export type RoomType = z.infer<typeof roomTypeSchema>;

/** A task offered for some kinds of rooms. */
export const taskPresetSchema = z.object({
  id: z.string(),
  name: localizedNameSchema,
  /** Suggested frequency, which users change for themselves. */
  frequency: frequencySchema,
  /** Suggested too. */
  difficulty: difficultySchema,
  roomTypeIds: z.array(z.string()),
});
export type TaskPreset = z.infer<typeof taskPresetSchema>;

/** What users choose their rooms and tasks from, in the order it shows. */
export const catalogSchema = z.object({
  roomTypes: z.array(roomTypeSchema),
  taskPresets: z.array(taskPresetSchema),
});
export type Catalog = z.infer<typeof catalogSchema>;

export const tidyTaskSchema = z.object({
  id: z.string(),
  /** The preset it was made from; null if it was deleted or if the user named the task. */
  presetId: z.string().nullable(),
  name: localizedNameSchema,
  frequency: frequencySchema,
  difficulty: difficultySchema,
  /** The last cleaning; when the task was added until there is one. */
  lastDoneAt: z.iso.datetime(),
  /** Doing it from then on earns points; before, it is only recorded. */
  pointsFrom: z.iso.datetime(),
});
export type TidyTask = z.infer<typeof tidyTaskSchema>;

const percentSchema = z.number().int().min(0).max(100);
/** The part of an image to show when it is cropped, as in the `object-position` of CSS. */
export const imagePositionSchema = z.object({ x: percentSchema, y: percentSchema });
export type ImagePosition = z.infer<typeof imagePositionSchema>;

export const CENTERED_IMAGE: ImagePosition = { x: 50, y: 50 };

/**
 * A house holding rooms, of the user or shared with them: guests see everything in it, and mark
 * its tasks as done. Its name is the same in every language.
 */
export const tidyHouseSchema = shareAccessSchema.extend({
  id: z.string(),
  name: z.string(),
  /** Changes with the image; null without one. */
  imageId: z.string().nullable(),
  imagePosition: imagePositionSchema,
});
export type TidyHouse = z.infer<typeof tidyHouseSchema>;

/** Address of the image of a house, on the same origin as the page. */
export function houseImagePath(houseId: string, imageId: string): string {
  return `/api/tidy/houses/${encodeURIComponent(houseId)}/images/${encodeURIComponent(imageId)}`;
}

/** The houses of the user, in the order they want to see them. */
export const houseOrderBodySchema = z.object({ houseIds: orderedIdsSchema });
export type HouseOrderBody = z.infer<typeof houseOrderBodySchema>;

export const houseBodySchema = z.object({ name: tidyNameSchema });
export type HouseBody = z.infer<typeof houseBodySchema>;

export const updateHouseBodySchema = houseBodySchema.extend({
  /** Of its current image; left as it is without it. */
  imagePosition: imagePositionSchema.optional(),
});
export type UpdateHouseBody = z.infer<typeof updateHouseBodySchema>;

const percentQuerySchema = z.coerce.number().pipe(percentSchema).default(50);
/** The position of an image sent: its request carries nothing else than the file. */
export const houseImageQuerySchema = z.object({ x: percentQuerySchema, y: percentQuerySchema });

export const tidyRoomSchema = z.object({
  id: z.string(),
  houseId: z.string(),
  roomTypeId: z.string().nullable(),
  name: localizedNameSchema,
  tasks: z.array(tidyTaskSchema),
});
export type TidyRoom = z.infer<typeof tidyRoomSchema>;

/** A name typed by a user, in the language they were using. */
const typedNameShape = { name: tidyNameSchema, locale: z.enum(TIDY_LOCALES) };

export const createRoomBodySchema = z.object({
  ...typedNameShape,
  houseId: z.string().min(1),
  roomTypeId: z.string().min(1),
});
export type CreateRoomBody = z.infer<typeof createRoomBodySchema>;

export const renameRoomBodySchema = z.object(typedNameShape);
export type RenameRoomBody = z.infer<typeof renameRoomBodySchema>;

/** A task its user names, called the same in every language: it only exists in its room. */
export const customTaskSchema = z.object({
  name: tidyNameSchema.max(CUSTOM_TASK_NAME_MAX_LENGTH),
  frequency: frequencySchema,
  difficulty: difficultySchema,
});
export type CustomTask = z.infer<typeof customTaskSchema>;

/** The tasks to add to a room, from presets or named by the user, each with its frequency and difficulty. */
export const addTasksBodySchema = z.object({
  tasks: z
    .array(
      z.union([
        z.object({
          presetId: z.string().min(1),
          frequency: frequencySchema,
          difficulty: difficultySchema,
        }),
        customTaskSchema,
      ]),
    )
    .min(1)
    .max(500),
});
export type AddTasksBody = z.infer<typeof addTasksBodySchema>;

/** Everything that can be changed in a task, sent as a whole. */
export const updateTaskBodySchema = z.object({
  ...typedNameShape,
  /** A room of the same house. */
  roomId: z.string().min(1),
  frequency: frequencySchema,
  /** For the next times: what was done keeps the points it earned. */
  difficulty: difficultySchema,
});
export type UpdateTaskBody = z.infer<typeof updateTaskBodySchema>;

/** When a task was done: now, unless told otherwise. */
export const completeTaskBodySchema = z.object({ doneAt: z.iso.datetime().optional() });
export type CompleteTaskBody = z.infer<typeof completeTaskBodySchema>;

/** A cleaning done, as the history shows it. */
export const historyEntrySchema = z.object({
  id: z.string(),
  taskName: localizedNameSchema,
  /** That of the task at that time, whatever became of it. */
  difficulty: difficultySchema,
  /** What it earned, kept too; 0 when the task was done again too early. */
  points: z.number().int().min(0),
  /** Null once the room is deleted; its name stays. */
  roomId: z.string().nullable(),
  roomName: localizedNameSchema,
  /** The house of the room, whose `id` is null once deleted; null if it never had one. */
  house: z.object({ id: z.string().nullable(), name: z.string() }).nullable(),
  doneAt: z.iso.datetime(),
  /** Who did it; null once their account is deleted. */
  doneBy: personSchema.nullable(),
  /** Whether the user can delete it, the house being theirs. */
  canDelete: z.boolean(),
});
export type HistoryEntry = z.infer<typeof historyEntrySchema>;

/** What deleting an entry of the history does to its task. */
export const historyDeletionSchema = z.discriminatedUnion('task', [
  /** It goes back to when it was last done before or, if it never was, to when it was added. */
  z.object({ task: z.literal('REVERTED'), lastDoneAt: z.iso.datetime() }),
  /** It stays as it is, having been done again since. */
  z.object({ task: z.literal('UNCHANGED') }),
  /** There is no task anymore. */
  z.object({ task: z.literal('GONE') }),
]);
export type HistoryDeletion = z.infer<typeof historyDeletionSchema>;

export const historyQuerySchema = z.object({
  /** That of the previous page, given with it. */
  cursor: z.string().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(HISTORY_PAGE_SIZE),
});

export const historyPageSchema = z.object({
  items: z.array(historyEntrySchema),
  /** Cursor of the next page; null on the last one. */
  nextCursor: z.string().nullable(),
});
export type HistoryPage = z.infer<typeof historyPageSchema>;

/** Tells the people of a shared house that it changed, or that they may have lost access to it. */
export const tidyEventSchema = z.object({ houseId: z.string() });
export type TidyEvent = z.infer<typeof tidyEventSchema>;

/** What the administrator fills in. */
const nameInputSchema = z.object({ fr: tidyNameSchema, en: tidyNameSchema });

export const roomTypeInputSchema = z.object({ name: nameInputSchema });
export type RoomTypeInput = z.infer<typeof roomTypeInputSchema>;

export const taskPresetInputSchema = z.object({
  name: nameInputSchema,
  frequency: frequencySchema,
  difficulty: difficultySchema,
  roomTypeIds: z.array(z.string().min(1)).min(1),
});
export type TaskPresetInput = z.infer<typeof taskPresetInputSchema>;

/** Error bodies carry a code only: the web application translates it. */
export const tidyErrorSchema = z.object({
  code: z.enum([
    'AUTH_REQUIRED',
    'FORBIDDEN',
    'INVALID_INPUT',
    'INVALID_CURSOR',
    'HOUSE_NOT_FOUND',
    'OWN_EMAIL',
    'TOO_MANY_MEMBERS',
    'SHARE_NOT_FOUND',
    'IMAGE_NOT_FOUND',
    'INVALID_IMAGE',
    'ROOM_NOT_FOUND',
    'TASK_NOT_FOUND',
    'HISTORY_ENTRY_NOT_FOUND',
    'DATE_IN_FUTURE',
    'ROOM_TYPE_NOT_FOUND',
    'ROOM_TYPE_IS_CUSTOM',
    /** Some tasks of the catalogue are only offered for this kind of room. */
    'ROOM_TYPE_IN_USE',
    'TASK_PRESET_NOT_FOUND',
  ]),
});
export type TidyErrorCode = z.infer<typeof tidyErrorSchema>['code'];
