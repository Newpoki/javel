import { shareBodySchema, type SharingUser } from '@javel/shared-utils/sharing';
import {
  addTasksBodySchema,
  completeTaskBodySchema,
  createRoomBodySchema,
  historyQuerySchema,
  houseBodySchema,
  houseImageQuerySchema,
  houseOrderBodySchema,
  renameRoomBodySchema,
  roomTypeInputSchema,
  taskPresetInputSchema,
  updateHouseBodySchema,
  updateTaskBodySchema,
  type TidyErrorCode,
} from '@javel/tidy-utils';
import {
  createInMemoryTidy,
  TEST_GUEST,
  type InMemoryTidyOptions,
} from '@javel/tidy-utils/testing';
import { http, HttpResponse, type JsonBodyType } from 'msw';
import type { z } from 'zod';

const fail = (status: number, code: TidyErrorCode) => HttpResponse.json({ code }, { status });

const answer = (result: JsonBodyType | null, missing: TidyErrorCode) =>
  result === null ? fail(404, missing) : HttpResponse.json(result);

const answerDeleted = (deleted: boolean, missing: TidyErrorCode) =>
  deleted ? new HttpResponse(null, { status: 204 }) : fail(404, missing);

const read = async <T extends z.ZodType>(request: Request, schema: T): Promise<z.output<T>> =>
  schema.parse(await request.json());

const param = (value: string | readonly string[] | undefined) => String(value);

/** The user whose houses are mocked, as in the mocked session. */
export const mockUser: SharingUser = { id: 'mock-user', email: 'ada@example.com' };
const PERSON = { id: 'mock-user', name: 'Ada Lovelace', email: 'ada@example.com', image: null };

/**
 * Mocks of the Tidy API, for tests only (MSW `setupServer`), over houses kept in memory:
 * `tidy` gives tests what was saved.
 */
export function createTidyMocks(options: InMemoryTidyOptions = {}) {
  const tidy = createInMemoryTidy({ people: [PERSON, TEST_GUEST], ...options, owner: mockUser });
  const api = '/api/tidy';
  let imageCount = 0;

  const handlers = [
    http.get(`${api}/catalog`, async () => HttpResponse.json(await tidy.getCatalog())),
    http.get(`${api}/houses`, async () => HttpResponse.json(await tidy.listHouses(mockUser))),
    http.post(`${api}/houses`, async ({ request }) =>
      HttpResponse.json(await tidy.createHouse(mockUser, await read(request, houseBodySchema)), {
        status: 201,
      }),
    ),
    http.put(`${api}/house-order`, async ({ request }) => {
      const { houseIds } = await read(request, houseOrderBodySchema);
      await tidy.reorderHouses(mockUser, houseIds);
      return new HttpResponse(null, { status: 204 });
    }),
    http.patch(`${api}/houses/:id`, async ({ params, request }) =>
      answer(
        await tidy.updateHouse(
          mockUser,
          param(params['id']),
          await read(request, updateHouseBodySchema),
        ),
        'HOUSE_NOT_FOUND',
      ),
    ),
    http.delete(`${api}/houses/:id`, async ({ params }) =>
      answerDeleted(
        (await tidy.deleteHouse(mockUser, param(params['id']))) !== null,
        'HOUSE_NOT_FOUND',
      ),
    ),
    http.put(`${api}/houses/:id/image`, async ({ params, request }) => {
      const { searchParams } = new URL(request.url);
      const saved = await tidy.setHouseImage(mockUser, param(params['id']), {
        id: `image-${String(++imageCount)}`,
        contentType: 'image/jpeg',
        position: houseImageQuerySchema.parse(Object.fromEntries(searchParams)),
      });
      return answer(saved?.house ?? null, 'HOUSE_NOT_FOUND');
    }),
    http.delete(`${api}/houses/:id/image`, async ({ params }) => {
      const saved = await tidy.setHouseImage(mockUser, param(params['id']), null);
      return answer(saved?.house ?? null, 'HOUSE_NOT_FOUND');
    }),
    http.get(`${api}/houses/:id/sharing`, async ({ params }) =>
      answer(await tidy.getHouseSharing(mockUser, param(params['id'])), 'HOUSE_NOT_FOUND'),
    ),
    http.post(`${api}/houses/:id/shares`, async ({ params, request }) => {
      const { emails } = await read(request, shareBodySchema);
      const sharing = await tidy.shareHouse(mockUser, param(params['id']), emails);
      return typeof sharing === 'string' ? fail(409, sharing) : answer(sharing, 'HOUSE_NOT_FOUND');
    }),
    http.delete(`${api}/houses/:id/shares/:shareId`, async ({ params }) =>
      answer(
        await tidy.removeHouseShare(mockUser, param(params['id']), param(params['shareId'])),
        'SHARE_NOT_FOUND',
      ),
    ),
    http.delete(`${api}/houses/:id/membership`, async ({ params }) =>
      answerDeleted(await tidy.leaveHouse(mockUser, param(params['id'])), 'HOUSE_NOT_FOUND'),
    ),
    http.get(`${api}/rooms`, async () => HttpResponse.json(await tidy.listRooms(mockUser))),
    http.post(`${api}/rooms`, async ({ request }) => {
      const room = await tidy.createRoom(mockUser, await read(request, createRoomBodySchema));
      return typeof room === 'string'
        ? fail(room === 'HOUSE_NOT_FOUND' ? 404 : 400, room)
        : HttpResponse.json(room, { status: 201 });
    }),
    http.patch(`${api}/rooms/:id`, async ({ params, request }) =>
      answer(
        await tidy.renameRoom(
          mockUser,
          param(params['id']),
          await read(request, renameRoomBodySchema),
        ),
        'ROOM_NOT_FOUND',
      ),
    ),
    http.delete(`${api}/rooms/:id`, async ({ params }) =>
      answerDeleted(await tidy.deleteRoom(mockUser, param(params['id'])), 'ROOM_NOT_FOUND'),
    ),
    http.post(`${api}/rooms/:id/tasks`, async ({ params, request }) =>
      answer(
        await tidy.addTasks(mockUser, param(params['id']), await read(request, addTasksBodySchema)),
        'ROOM_NOT_FOUND',
      ),
    ),
    http.put(`${api}/tasks/:id`, async ({ params, request }) => {
      const task = await tidy.updateTask(
        mockUser,
        param(params['id']),
        await read(request, updateTaskBodySchema),
      );
      return task === 'ROOM_NOT_FOUND' ? fail(404, task) : answer(task, 'TASK_NOT_FOUND');
    }),
    http.delete(`${api}/tasks/:id`, async ({ params }) =>
      answerDeleted(await tidy.deleteTask(mockUser, param(params['id'])), 'TASK_NOT_FOUND'),
    ),
    http.post(`${api}/tasks/:id/completions`, async ({ params, request }) => {
      const { doneAt } = await read(request, completeTaskBodySchema);
      return answer(
        await tidy.completeTask(
          mockUser,
          param(params['id']),
          doneAt === undefined ? new Date() : new Date(doneAt),
        ),
        'TASK_NOT_FOUND',
      );
    }),
    http.get(`${api}/history`, async ({ request }) => {
      const { searchParams } = new URL(request.url);
      const { cursor, limit } = historyQuerySchema.parse(Object.fromEntries(searchParams));
      const [date = '', id = ''] = cursor?.split('/') ?? [];
      const { items, next } = await tidy.getHistory(mockUser, {
        cursor: cursor === undefined ? undefined : { date: new Date(date), id },
        limit,
      });
      const nextCursor = next === null ? null : `${next.date.toISOString()}/${next.id}`;
      return HttpResponse.json({ items, nextCursor });
    }),
    http.get(`${api}/history/:id/deletion`, async ({ params }) =>
      answer(
        await tidy.getHistoryDeletion(mockUser, param(params['id'])),
        'HISTORY_ENTRY_NOT_FOUND',
      ),
    ),
    http.delete(`${api}/history/:id`, async ({ params }) =>
      answerDeleted(
        await tidy.deleteHistoryEntry(mockUser, param(params['id'])),
        'HISTORY_ENTRY_NOT_FOUND',
      ),
    ),

    http.post(`${api}/admin/room-types`, async ({ request }) =>
      HttpResponse.json(await tidy.createRoomType(await read(request, roomTypeInputSchema)), {
        status: 201,
      }),
    ),
    http.put(`${api}/admin/room-types/:id`, async ({ params, request }) =>
      answer(
        await tidy.updateRoomType(param(params['id']), await read(request, roomTypeInputSchema)),
        'ROOM_TYPE_NOT_FOUND',
      ),
    ),
    http.delete(`${api}/admin/room-types/:id`, async ({ params }) => {
      const rejection = await tidy.deleteRoomType(param(params['id']));
      return rejection === null
        ? new HttpResponse(null, { status: 204 })
        : fail(rejection === 'ROOM_TYPE_NOT_FOUND' ? 404 : 409, rejection);
    }),
    http.post(`${api}/admin/task-presets`, async ({ request }) =>
      HttpResponse.json(await tidy.createTaskPreset(await read(request, taskPresetInputSchema)), {
        status: 201,
      }),
    ),
    http.put(`${api}/admin/task-presets/:id`, async ({ params, request }) =>
      answer(
        await tidy.updateTaskPreset(
          param(params['id']),
          await read(request, taskPresetInputSchema),
        ),
        'TASK_PRESET_NOT_FOUND',
      ),
    ),
    http.delete(`${api}/admin/task-presets/:id`, async ({ params }) =>
      answerDeleted(await tidy.deleteTaskPreset(param(params['id'])), 'TASK_PRESET_NOT_FOUND'),
    ),
  ];

  return { handlers, tidy };
}
