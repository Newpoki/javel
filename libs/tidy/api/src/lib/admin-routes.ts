import type { Authenticate } from '@javel/auth-api';
import {
  roomTypeInputSchema,
  roomTypeSchema,
  taskPresetInputSchema,
  taskPresetSchema,
  tidyErrorSchema,
} from '@javel/tidy-utils';
import type { FastifyInstance } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { z } from 'zod';

import { fail } from './errors.ts';
import type { RoomTypeRejection, TidyRepository } from './repository.ts';

export type AdminRoutesOptions = {
  repository: TidyRepository;
  authenticate: Authenticate;
};

const idParamsSchema = z.object({ id: z.string().min(1) });

const REJECTION_STATUS = {
  ROOM_TYPE_NOT_FOUND: 404,
  ROOM_TYPE_IS_CUSTOM: 409,
  ROOM_TYPE_IN_USE: 409,
} as const satisfies Record<RoomTypeRejection, number>;

/**
 * Routes changing the catalogue, registered under `/api/tidy/admin`. The hook below guards
 * every route of this plugin, those added later included.
 */
export async function adminRoutes(
  fastify: FastifyInstance,
  { repository, authenticate }: AdminRoutesOptions,
): Promise<void> {
  const app = fastify.withTypeProvider<ZodTypeProvider>();

  // On request, before any body is read: only administrators go further.
  app.addHook('onRequest', async (request, reply) => {
    const user = await authenticate(request);
    if (user === null) {
      return fail(reply, 401, 'AUTH_REQUIRED');
    }
    return user.isAdmin ? undefined : fail(reply, 403, 'FORBIDDEN');
  });

  app.post(
    '/room-types',
    { schema: { body: roomTypeInputSchema, response: { 201: roomTypeSchema } } },
    async (request, reply) => reply.status(201).send(await repository.createRoomType(request.body)),
  );

  app.put(
    '/room-types/:id',
    {
      schema: {
        params: idParamsSchema,
        body: roomTypeInputSchema,
        response: { 200: roomTypeSchema, 404: tidyErrorSchema },
      },
    },
    async (request, reply) =>
      (await repository.updateRoomType(request.params.id, request.body)) ??
      fail(reply, 404, 'ROOM_TYPE_NOT_FOUND'),
  );

  app.delete(
    '/room-types/:id',
    {
      schema: {
        params: idParamsSchema,
        response: { 204: z.null(), 404: tidyErrorSchema, 409: tidyErrorSchema },
      },
    },
    async (request, reply) => {
      const rejection = await repository.deleteRoomType(request.params.id);
      return rejection === null
        ? reply.status(204).send(null)
        : fail(reply, REJECTION_STATUS[rejection], rejection);
    },
  );

  app.post(
    '/task-presets',
    {
      schema: {
        body: taskPresetInputSchema,
        response: { 201: taskPresetSchema, 400: tidyErrorSchema },
      },
    },
    async (request, reply) => {
      const preset = await repository.createTaskPreset(request.body);
      return preset === 'ROOM_TYPE_NOT_FOUND'
        ? fail(reply, 400, preset)
        : reply.status(201).send(preset);
    },
  );

  app.put(
    '/task-presets/:id',
    {
      schema: {
        params: idParamsSchema,
        body: taskPresetInputSchema,
        response: { 200: taskPresetSchema, 400: tidyErrorSchema, 404: tidyErrorSchema },
      },
    },
    async (request, reply) => {
      const preset = await repository.updateTaskPreset(request.params.id, request.body);
      if (preset === 'ROOM_TYPE_NOT_FOUND') {
        return fail(reply, 400, preset);
      }
      return preset ?? fail(reply, 404, 'TASK_PRESET_NOT_FOUND');
    },
  );

  app.delete(
    '/task-presets/:id',
    { schema: { params: idParamsSchema, response: { 204: z.null(), 404: tidyErrorSchema } } },
    async (request, reply) =>
      (await repository.deleteTaskPreset(request.params.id))
        ? reply.status(204).send(null)
        : fail(reply, 404, 'TASK_PRESET_NOT_FOUND'),
  );
}
