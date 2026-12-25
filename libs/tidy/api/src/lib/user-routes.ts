import { randomUUID } from 'node:crypto';

import {
  acceptImages,
  createLiveEvents,
  decodeCursor,
  encodeCursor,
  EVENT_STREAM_HEADERS,
  readImage,
  type ImageStorage,
} from '@javel/shared-api';
import { IMAGE_MAX_SIZE, IMAGE_TYPES } from '@javel/shared-utils/images';
import { shareBodySchema, sharingSchema, type SharingUser } from '@javel/shared-utils/sharing';
import {
  addTasksBodySchema,
  catalogSchema,
  completeTaskBodySchema,
  createRoomBodySchema,
  historyDeletionSchema,
  historyPageSchema,
  historyQuerySchema,
  houseBodySchema,
  houseImageQuerySchema,
  houseOrderBodySchema,
  renameRoomBodySchema,
  tidyErrorSchema,
  tidyHouseSchema,
  tidyRoomSchema,
  tidyTaskSchema,
  updateHouseBodySchema,
  updateTaskBodySchema,
  type TidyEvent,
} from '@javel/tidy-utils';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { z } from 'zod';

import type { AdminRoutesOptions } from './admin-routes.ts';
import { fail } from './errors.ts';
import type { HouseImage, Place } from './repository.ts';

export type UserRoutesOptions = AdminRoutesOptions & { images: ImageStorage };

/** How far ahead the clock of a device may be. */
const CLOCK_TOLERANCE = 5 * 60 * 1000;

const houseParamsSchema = z.object({ houseId: z.string().min(1) });
const shareParamsSchema = houseParamsSchema.extend({ shareId: z.string().min(1) });
const imageParamsSchema = houseParamsSchema.extend({ imageId: z.string().min(1) });
const roomParamsSchema = z.object({ roomId: z.string().min(1) });
const entryParamsSchema = z.object({ entryId: z.string().min(1) });
const taskParamsSchema = z.object({ taskId: z.string().min(1) });

const fileNameOf = ({ id, contentType }: HouseImage) => `${id}.${IMAGE_TYPES[contentType]}`;

/** Routes of the houses of the signed-in user, and of those shared with them, registered under `/api/tidy`. */
export async function userRoutes(
  fastify: FastifyInstance,
  { repository, images, authenticate }: UserRoutesOptions,
): Promise<void> {
  const app = fastify.withTypeProvider<ZodTypeProvider>();

  // Every route needs a signed-in user; handlers read it from here.
  const users = new WeakMap<FastifyRequest, SharingUser>();
  app.addHook('onRequest', async (request, reply) => {
    const user = await authenticate(request);
    if (user === null) {
      return fail(reply, 401, 'AUTH_REQUIRED');
    }
    users.set(request, { id: user.id, email: user.email });
    return undefined;
  });
  const userOf = (request: FastifyRequest): SharingUser => {
    const user = users.get(request);
    if (user === undefined) {
      throw new Error('The request went through without authentication.');
    }
    return user;
  };

  /** Removes an image no longer used. The request succeeded: a file left behind only gets logged. */
  const forget = async (image: HouseImage | null) => {
    try {
      if (image !== null) {
        await images.remove(fileNameOf(image));
      }
    } catch (error) {
      app.log.error(error, 'Could not remove the image of a house');
    }
  };

  const events = createLiveEvents<TidyEvent>();
  app.addHook('preClose', async () => {
    events.close();
  });
  /** A problem telling the others about a change must not make it look refused: it gets logged. */
  const audienceOf = async (place: Place) => {
    try {
      return await repository.getAudience(place);
    } catch (error) {
      app.log.error(error, 'Could not find who to tell about a change');
      return null;
    }
  };
  const announce = (audience: Awaited<ReturnType<typeof audienceOf>>) => {
    if (audience !== null) {
      events.publish(audience, { houseId: audience.houseId });
    }
  };
  /**
   * Makes a change in the house of `place`, then tells those who could access it before, unless
   * the change was refused: `null`, `false` or the reason why.
   */
  const announcing = async <T>(place: Place, change: () => Promise<T>): Promise<T> => {
    const audience = await audienceOf(place);
    const result = await change();
    if (result !== null && result !== false && typeof result !== 'string') {
      announce(audience);
    }
    return result;
  };

  app.get(
    '/events',
    // A HEAD request would open a stream nobody reads.
    { exposeHeadRoute: false },
    (request, reply) => reply.headers(EVENT_STREAM_HEADERS).send(events.connect(userOf(request))),
  );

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

  // The order is personal: nobody else is told.
  app.put(
    '/house-order',
    { schema: { body: houseOrderBodySchema, response: { 204: z.null() } } },
    async (request, reply) => {
      await repository.reorderHouses(userOf(request), request.body.houseIds);
      return reply.status(204).send(null);
    },
  );

  app.patch(
    '/houses/:houseId',
    {
      schema: {
        params: houseParamsSchema,
        body: updateHouseBodySchema,
        response: { 200: tidyHouseSchema, 404: tidyErrorSchema },
      },
    },
    async (request, reply) =>
      (await announcing(request.params, () =>
        repository.updateHouse(userOf(request), request.params.houseId, request.body),
      )) ?? fail(reply, 404, 'HOUSE_NOT_FOUND'),
  );

  app.delete(
    '/houses/:houseId',
    { schema: { params: houseParamsSchema, response: { 204: z.null(), 404: tidyErrorSchema } } },
    async (request, reply) => {
      const deleted = await announcing(request.params, () =>
        repository.deleteHouse(userOf(request), request.params.houseId),
      );
      if (deleted === null) {
        return fail(reply, 404, 'HOUSE_NOT_FOUND');
      }
      await forget(deleted.image);
      return reply.status(204).send(null);
    },
  );

  acceptImages(app);

  app.put(
    '/houses/:houseId/image',
    {
      bodyLimit: IMAGE_MAX_SIZE,
      schema: {
        params: houseParamsSchema,
        querystring: houseImageQuerySchema,
        response: { 200: tidyHouseSchema, 400: tidyErrorSchema, 404: tidyErrorSchema },
      },
    },
    async (request, reply) => {
      const received = readImage(request.body);
      if (received === null) {
        return fail(reply, 400, 'INVALID_IMAGE');
      }
      const image = { id: randomUUID(), contentType: received.contentType };
      await images.save(fileNameOf(image), received.content);
      const saved = await announcing(request.params, () =>
        repository.setHouseImage(userOf(request), request.params.houseId, {
          ...image,
          position: request.query,
        }),
      );
      if (saved === null) {
        await forget(image);
        return fail(reply, 404, 'HOUSE_NOT_FOUND');
      }
      await forget(saved.previous);
      return saved.house;
    },
  );

  app.delete(
    '/houses/:houseId/image',
    {
      schema: {
        params: houseParamsSchema,
        response: { 200: tidyHouseSchema, 404: tidyErrorSchema },
      },
    },
    async (request, reply) => {
      const saved = await announcing(request.params, () =>
        repository.setHouseImage(userOf(request), request.params.houseId, null),
      );
      if (saved === null) {
        return fail(reply, 404, 'HOUSE_NOT_FOUND');
      }
      await forget(saved.previous);
      return saved.house;
    },
  );

  app.get(
    '/houses/:houseId/images/:imageId',
    { schema: { params: imageParamsSchema } },
    async (request, reply) => {
      const { houseId, imageId } = request.params;
      const image = await repository.getHouseImage(userOf(request), houseId);
      const content = image?.id === imageId ? await images.read(fileNameOf(image)) : null;
      if (image === null || content === null) {
        return fail(reply, 404, 'IMAGE_NOT_FOUND');
      }
      // Never changes: a new image gets a new address. Only the browsers of those who see it keep it.
      return reply
        .header('Cache-Control', 'private, max-age=31536000, immutable')
        .type(image.contentType)
        .send(content);
    },
  );

  app.get(
    '/houses/:houseId/sharing',
    {
      schema: {
        params: houseParamsSchema,
        response: { 200: sharingSchema, 404: tidyErrorSchema },
      },
    },
    async (request, reply) =>
      (await repository.getHouseSharing(userOf(request), request.params.houseId)) ??
      fail(reply, 404, 'HOUSE_NOT_FOUND'),
  );

  app.post(
    '/houses/:houseId/shares',
    {
      schema: {
        params: houseParamsSchema,
        body: shareBodySchema,
        response: { 200: sharingSchema, 404: tidyErrorSchema, 409: tidyErrorSchema },
      },
    },
    async (request, reply) => {
      const sharing = await repository.shareHouse(
        userOf(request),
        request.params.houseId,
        request.body.emails,
      );
      if (typeof sharing === 'string') {
        return fail(reply, 409, sharing);
      }
      if (sharing === null) {
        return fail(reply, 404, 'HOUSE_NOT_FOUND');
      }
      // With those who have just been given access.
      announce(await audienceOf(request.params));
      return sharing;
    },
  );

  app.delete(
    '/houses/:houseId/shares/:shareId',
    {
      schema: {
        params: shareParamsSchema,
        response: { 200: sharingSchema, 404: tidyErrorSchema },
      },
    },
    async (request, reply) => {
      const { houseId, shareId } = request.params;
      return (
        (await announcing(request.params, () =>
          repository.removeHouseShare(userOf(request), houseId, shareId),
        )) ?? fail(reply, 404, 'SHARE_NOT_FOUND')
      );
    },
  );

  // The user leaves a house shared with them.
  app.delete(
    '/houses/:houseId/membership',
    { schema: { params: houseParamsSchema, response: { 204: z.null(), 404: tidyErrorSchema } } },
    async (request, reply) =>
      (await announcing(request.params, () =>
        repository.leaveHouse(userOf(request), request.params.houseId),
      ))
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
      const room = await announcing(request.body, () =>
        repository.createRoom(userOf(request), request.body),
      );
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
      (await announcing(request.params, () =>
        repository.renameRoom(userOf(request), request.params.roomId, request.body),
      )) ?? fail(reply, 404, 'ROOM_NOT_FOUND'),
  );

  app.delete(
    '/rooms/:roomId',
    { schema: { params: roomParamsSchema, response: { 204: z.null(), 404: tidyErrorSchema } } },
    async (request, reply) =>
      (await announcing(request.params, () =>
        repository.deleteRoom(userOf(request), request.params.roomId),
      ))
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
      (await announcing(request.params, () =>
        repository.addTasks(userOf(request), request.params.roomId, request.body),
      )) ?? fail(reply, 404, 'ROOM_NOT_FOUND'),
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
      const task = await announcing(request.params, () =>
        repository.updateTask(userOf(request), request.params.taskId, request.body),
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
      (await announcing(request.params, () =>
        repository.deleteTask(userOf(request), request.params.taskId),
      ))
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
      const task = await announcing(request.params, () =>
        repository.completeTask(
          userOf(request),
          request.params.taskId,
          new Date(Math.min(moment, now)),
        ),
      );
      return task ?? fail(reply, 404, 'TASK_NOT_FOUND');
    },
  );

  app.get(
    '/history',
    {
      schema: {
        querystring: historyQuerySchema,
        response: { 200: historyPageSchema, 400: tidyErrorSchema },
      },
    },
    async (request, reply) => {
      const { cursor, limit } = request.query;
      const decoded = cursor === undefined ? undefined : decodeCursor(cursor);
      if (decoded === null) {
        return fail(reply, 400, 'INVALID_CURSOR');
      }
      const { items, next } = await repository.getHistory(userOf(request), {
        cursor: decoded,
        limit,
      });
      return { items, nextCursor: next === null ? null : encodeCursor(next) };
    },
  );

  app.get(
    '/history/:entryId/deletion',
    {
      schema: {
        params: entryParamsSchema,
        response: { 200: historyDeletionSchema, 404: tidyErrorSchema },
      },
    },
    async (request, reply) =>
      (await repository.getHistoryDeletion(userOf(request), request.params.entryId)) ??
      fail(reply, 404, 'HISTORY_ENTRY_NOT_FOUND'),
  );

  app.delete(
    '/history/:entryId',
    { schema: { params: entryParamsSchema, response: { 204: z.null(), 404: tidyErrorSchema } } },
    async (request, reply) =>
      (await announcing(request.params, () =>
        repository.deleteHistoryEntry(userOf(request), request.params.entryId),
      ))
        ? reply.status(204).send(null)
        : fail(reply, 404, 'HISTORY_ENTRY_NOT_FOUND'),
  );
}
