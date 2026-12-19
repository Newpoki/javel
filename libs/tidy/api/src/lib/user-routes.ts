import {
  addTasksBodySchema,
  catalogSchema,
  completeTaskBodySchema,
  createRoomBodySchema,
  historyPageSchema,
  historyQuerySchema,
  houseBodySchema,
  renameRoomBodySchema,
  tidyErrorSchema,
  tidyHouseSchema,
  tidyRoomSchema,
  tidyTaskSchema,
  updateTaskBodySchema,
} from '@javel/tidy-utils';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { z } from 'zod';

import type { AdminRoutesOptions } from './admin-routes.ts';
import { fail } from './errors.ts';

/** How far ahead the clock of a device may be. */
const CLOCK_TOLERANCE = 5 * 60 * 1000;

const houseParamsSchema = z.object({ houseId: z.string().min(1) });
const roomParamsSchema = z.object({ roomId: z.string().min(1) });
const taskParamsSchema = z.object({ taskId: z.string().min(1) });

/** Routes of the houses of the signed-in user, registered under `/api/tidy`. */
export async function userRoutes(
  fastify: FastifyInstance,
  { repository, authenticate }: AdminRoutesOptions,
): Promise<void> {
  const app = fastify.withTypeProvider<ZodTypeProvider>();

  // Every route needs a signed-in user; handlers read it from here.
  const users = new WeakMap<FastifyRequest, string>();
  app.addHook('onRequest', async (request, reply) => {
    const user = await authenticate(request);
    if (user === null) {
      return fail(reply, 401, 'AUTH_REQUIRED');
    }
    users.set(request, user.id);
    return undefined;
  });
  const userOf = (request: FastifyRequest): string => {
    const user = users.get(request);
    if (user === undefined) {
      throw new Error('The request went through without authentication.');
    }
    return user;
  };

  app.get('/catalog', { schema: { response: { 200: catalogSchema } } }, () =>
    repository.getCatalog(),
  );

  app.get('/houses', { schema: { response: { 200: z.array(tidyHouseSchema) } } }, (request) =>
    repository.listHouses(userOf(request)),
  );

  app.post(
    '/houses',
    { schema: { body: houseBodySchema, response: { 201: tidyHouseSchema } } },
    async (request, reply) =>
      reply.status(201).send(await repository.createHouse(userOf(request), request.body)),
  );

  app.patch(
    '/houses/:houseId',
    {
      schema: {
        params: houseParamsSchema,
        body: houseBodySchema,
        response: { 200: tidyHouseSchema, 404: tidyErrorSchema },
      },
    },
    async (request, reply) =>
      (await repository.renameHouse(userOf(request), request.params.houseId, request.body)) ??
      fail(reply, 404, 'HOUSE_NOT_FOUND'),
  );

  app.delete(
    '/houses/:houseId',
    { schema: { params: houseParamsSchema, response: { 204: z.null(), 404: tidyErrorSchema } } },
    async (request, reply) =>
      (await repository.deleteHouse(userOf(request), request.params.houseId))
        ? reply.status(204).send(null)
        : fail(reply, 404, 'HOUSE_NOT_FOUND'),
  );

  app.get('/rooms', { schema: { response: { 200: z.array(tidyRoomSchema) } } }, (request) =>
    repository.listRooms(userOf(request)),
  );

  app.post(
    '/rooms',
    {
      schema: {
        body: createRoomBodySchema,
        response: { 201: tidyRoomSchema, 400: tidyErrorSchema, 404: tidyErrorSchema },
      },
    },
    async (request, reply) => {
      const room = await repository.createRoom(userOf(request), request.body);
      if (typeof room === 'string') {
        return fail(reply, room === 'HOUSE_NOT_FOUND' ? 404 : 400, room);
      }
      return reply.status(201).send(room);
    },
  );

  app.patch(
    '/rooms/:roomId',
    {
      schema: {
        params: roomParamsSchema,
        body: renameRoomBodySchema,
        response: { 200: tidyRoomSchema, 404: tidyErrorSchema },
      },
    },
    async (request, reply) =>
      (await repository.renameRoom(userOf(request), request.params.roomId, request.body)) ??
      fail(reply, 404, 'ROOM_NOT_FOUND'),
  );

  app.delete(
    '/rooms/:roomId',
    { schema: { params: roomParamsSchema, response: { 204: z.null(), 404: tidyErrorSchema } } },
    async (request, reply) =>
      (await repository.deleteRoom(userOf(request), request.params.roomId))
        ? reply.status(204).send(null)
        : fail(reply, 404, 'ROOM_NOT_FOUND'),
  );

  app.post(
    '/rooms/:roomId/tasks',
    {
      schema: {
        params: roomParamsSchema,
        body: addTasksBodySchema,
        response: { 200: tidyRoomSchema, 404: tidyErrorSchema },
      },
    },
    async (request, reply) =>
      (await repository.addTasks(userOf(request), request.params.roomId, request.body)) ??
      fail(reply, 404, 'ROOM_NOT_FOUND'),
  );

  app.put(
    '/tasks/:taskId',
    {
      schema: {
        params: taskParamsSchema,
        body: updateTaskBodySchema,
        response: { 200: tidyTaskSchema, 404: tidyErrorSchema },
      },
    },
    async (request, reply) => {
      const task = await repository.updateTask(
        userOf(request),
        request.params.taskId,
        request.body,
      );
      if (task === null || task === 'ROOM_NOT_FOUND') {
        return fail(reply, 404, task ?? 'TASK_NOT_FOUND');
      }
      return task;
    },
  );

  app.delete(
    '/tasks/:taskId',
    { schema: { params: taskParamsSchema, response: { 204: z.null(), 404: tidyErrorSchema } } },
    async (request, reply) =>
      (await repository.deleteTask(userOf(request), request.params.taskId))
        ? reply.status(204).send(null)
        : fail(reply, 404, 'TASK_NOT_FOUND'),
  );

  app.post(
    '/tasks/:taskId/completions',
    {
      schema: {
        params: taskParamsSchema,
        body: completeTaskBodySchema,
        response: { 200: tidyTaskSchema, 400: tidyErrorSchema, 404: tidyErrorSchema },
      },
    },
    async (request, reply) => {
      const now = Date.now();
      const { doneAt } = request.body;
      const moment = doneAt === undefined ? now : Date.parse(doneAt);
      if (moment > now + CLOCK_TOLERANCE) {
        return fail(reply, 400, 'DATE_IN_FUTURE');
      }
      const task = await repository.completeTask(
        userOf(request),
        request.params.taskId,
        new Date(Math.min(moment, now)),
      );
      return task ?? fail(reply, 404, 'TASK_NOT_FOUND');
    },
  );

  app.get(
    '/history',
    { schema: { querystring: historyQuerySchema, response: { 200: historyPageSchema } } },
    (request) => repository.getHistory(userOf(request), request.query),
  );
}
