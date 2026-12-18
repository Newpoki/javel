import { randomUUID } from 'node:crypto';

import type { Authenticate } from '@javel/auth-api';
import {
  experienceInputSchema,
  experienceSchema,
  IMAGE_MAX_SIZE,
  IMAGE_TYPES,
  portfolioErrorSchema,
  projectInputSchema,
  projectSchema,
  uploadedImageSchema,
} from '@javel/portfolio-utils';
import type { FastifyInstance, FastifyReply } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { z } from 'zod';

import { fail } from './errors.ts';
import type { ImageStorage } from './image-storage.ts';
import { detectImageType } from './image-type.ts';
import type {
  PortfolioRepository,
  ProjectRejection,
  SavedProject,
  UnusedImagesFilter,
} from './repository.ts';

export type AdminRoutesOptions = {
  repository: PortfolioRepository;
  images: ImageStorage;
  authenticate: Authenticate;
};

const ONE_DAY = 24 * 60 * 60 * 1000;

const idParamsSchema = z.object({ id: z.string().min(1) });

const REJECTION_STATUS = {
  PROJECT_NOT_FOUND: 404,
  SLUG_TAKEN: 409,
  IMAGE_NOT_FOUND: 400,
} as const satisfies Record<ProjectRejection, number>;

/** Answers the saved project, or why it could not be. */
const sendSaved = (reply: FastifyReply, saved: SavedProject, status: 200 | 201) =>
  saved.rejection === undefined
    ? reply.status(status).send(saved.project)
    : fail(reply, REJECTION_STATUS[saved.rejection], saved.rejection);

/**
 * Routes of the admin panel, registered under `/api/portfolio/admin`. The hook
 * below guards every route of this plugin, those added later included.
 */
export async function adminRoutes(
  fastify: FastifyInstance,
  { repository, images, authenticate }: AdminRoutesOptions,
): Promise<void> {
  const app = fastify.withTypeProvider<ZodTypeProvider>();

  // On request, before any body is read: only the owner of the portfolio goes further.
  app.addHook('onRequest', async (request, reply) => {
    const user = await authenticate(request);
    if (user === null) {
      return fail(reply, 401, 'AUTH_REQUIRED');
    }
    return user.isAdmin ? undefined : fail(reply, 403, 'FORBIDDEN');
  });

  /** Removes images no project uses. The request succeeded: a file left behind only gets logged. */
  const cleanUp = async (filter: UnusedImagesFilter) => {
    try {
      const unused = await repository.forgetUnusedImages(filter);
      await Promise.all(unused.map((image) => images.remove(image.fileName)));
    } catch (error) {
      app.log.error(error, 'Could not remove the unused images of the portfolio');
    }
  };

  app.get('/projects', { schema: { response: { 200: z.array(projectSchema) } } }, () =>
    repository.listProjects(),
  );

  app.get(
    '/projects/:id',
    {
      schema: {
        params: idParamsSchema,
        response: { 200: projectSchema, 404: portfolioErrorSchema },
      },
    },
    async (request, reply) =>
      (await repository.getProject({ id: request.params.id })) ??
      fail(reply, 404, 'PROJECT_NOT_FOUND'),
  );

  app.post(
    '/projects',
    {
      schema: {
        body: projectInputSchema,
        response: { 201: projectSchema, 400: portfolioErrorSchema, 409: portfolioErrorSchema },
      },
    },
    async (request, reply) => sendSaved(reply, await repository.createProject(request.body), 201),
  );

  app.put(
    '/projects/:id',
    {
      schema: {
        params: idParamsSchema,
        body: projectInputSchema,
        response: {
          200: projectSchema,
          400: portfolioErrorSchema,
          404: portfolioErrorSchema,
          409: portfolioErrorSchema,
        },
      },
    },
    async (request, reply) => {
      const { id } = request.params;
      const previous = await repository.getProject({ id });
      const saved = await repository.updateProject(id, request.body);
      if (
        saved.project !== undefined &&
        previous !== null &&
        previous.imageId !== saved.project.imageId
      ) {
        await cleanUp({ id: previous.imageId });
      }
      return sendSaved(reply, saved, 200);
    },
  );

  app.delete(
    '/projects/:id',
    { schema: { params: idParamsSchema, response: { 204: z.null(), 404: portfolioErrorSchema } } },
    async (request, reply) => {
      const project = await repository.deleteProject(request.params.id);
      if (project === null) {
        return fail(reply, 404, 'PROJECT_NOT_FOUND');
      }
      await cleanUp({ id: project.imageId });
      return reply.status(204).send(null);
    },
  );

  app.get(
    '/experiences/:id',
    {
      schema: {
        params: idParamsSchema,
        response: { 200: experienceSchema, 404: portfolioErrorSchema },
      },
    },
    async (request, reply) =>
      (await repository.getExperience(request.params.id)) ??
      fail(reply, 404, 'EXPERIENCE_NOT_FOUND'),
  );

  app.post(
    '/experiences',
    {
      schema: {
        body: experienceInputSchema,
        response: { 201: experienceSchema, 400: portfolioErrorSchema },
      },
    },
    async (request, reply) =>
      reply.status(201).send(await repository.createExperience(request.body)),
  );

  app.put(
    '/experiences/:id',
    {
      schema: {
        params: idParamsSchema,
        body: experienceInputSchema,
        response: { 200: experienceSchema, 400: portfolioErrorSchema, 404: portfolioErrorSchema },
      },
    },
    async (request, reply) =>
      (await repository.updateExperience(request.params.id, request.body)) ??
      fail(reply, 404, 'EXPERIENCE_NOT_FOUND'),
  );

  app.delete(
    '/experiences/:id',
    { schema: { params: idParamsSchema, response: { 204: z.null(), 404: portfolioErrorSchema } } },
    async (request, reply) =>
      (await repository.deleteExperience(request.params.id))
        ? reply.status(204).send(null)
        : fail(reply, 404, 'EXPERIENCE_NOT_FOUND'),
  );

  // An image is the body of its request, as is.
  app.addContentTypeParser(
    Object.keys(IMAGE_TYPES),
    { parseAs: 'buffer', bodyLimit: IMAGE_MAX_SIZE },
    (_request, body, done) => {
      done(null, body);
    },
  );

  app.post(
    '/images',
    {
      bodyLimit: IMAGE_MAX_SIZE,
      schema: { response: { 201: uploadedImageSchema, 400: portfolioErrorSchema } },
    },
    async (request, reply) => {
      const content = request.body;
      const contentType = Buffer.isBuffer(content) ? detectImageType(content) : null;
      if (!Buffer.isBuffer(content) || contentType === null) {
        return fail(reply, 400, 'INVALID_IMAGE');
      }
      // Images uploaded for a form that was never saved.
      await cleanUp({ createdBefore: new Date(Date.now() - ONE_DAY) });

      const id = randomUUID();
      const fileName = `${id}.${IMAGE_TYPES[contentType]}`;
      await images.save(fileName, content);
      await repository.createImage({ id, fileName, contentType, size: content.length });
      return reply.status(201).send({ id });
    },
  );
}
