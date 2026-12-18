import {
  experienceSchema,
  portfolioErrorSchema,
  projectSchema,
  projectSummarySchema,
} from '@javel/portfolio-utils';
import type { FastifyInstance } from 'fastify';
import {
  hasZodFastifySchemaValidationErrors,
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from 'fastify-type-provider-zod';
import { z } from 'zod';

import { adminRoutes, type AdminRoutesOptions } from './admin-routes.ts';
import { fail } from './errors.ts';

export type PortfolioRoutesOptions = AdminRoutesOptions;

/**
 * Fastify plugin serving the content of the portfolio under `/api/portfolio`:
 * reading it is public, the admin routes that change it are the owner's.
 */
export async function portfolioRoutes(
  fastify: FastifyInstance,
  options: PortfolioRoutesOptions,
): Promise<void> {
  const { repository, images } = options;
  const app = fastify.withTypeProvider<ZodTypeProvider>();
  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);
  app.setErrorHandler((error, _request, reply) => {
    if (hasZodFastifySchemaValidationErrors(error)) {
      return fail(reply, 400, 'INVALID_INPUT');
    }
    // The other errors are Fastify's to answer.
    throw error;
  });

  await app.register(adminRoutes, { ...options, prefix: '/api/portfolio/admin' });

  app.get(
    '/api/portfolio/projects',
    { schema: { response: { 200: z.array(projectSummarySchema) } } },
    () => repository.listProjects(),
  );

  app.get(
    '/api/portfolio/projects/:slug',
    {
      schema: {
        params: z.object({ slug: z.string().min(1) }),
        response: { 200: projectSchema, 404: portfolioErrorSchema },
      },
    },
    async (request, reply) =>
      (await repository.getProject({ slug: request.params.slug })) ??
      fail(reply, 404, 'PROJECT_NOT_FOUND'),
  );

  app.get(
    '/api/portfolio/experiences',
    { schema: { response: { 200: z.array(experienceSchema) } } },
    () => repository.listExperiences(),
  );

  app.get(
    '/api/portfolio/images/:id',
    { schema: { params: z.object({ id: z.string().min(1) }) } },
    async (request, reply) => {
      const image = await repository.getImage(request.params.id);
      const content = image === null ? null : await images.read(image.fileName);
      if (image === null || content === null) {
        return fail(reply, 404, 'IMAGE_NOT_FOUND');
      }
      // An image never changes: a new one gets a new address.
      return reply
        .header('Cache-Control', 'public, max-age=31536000, immutable')
        .type(image.contentType)
        .send(content);
    },
  );
}
