import type { FastifyInstance } from 'fastify';
import {
  hasZodFastifySchemaValidationErrors,
  serializerCompiler,
  validatorCompiler,
} from 'fastify-type-provider-zod';

import { adminRoutes } from './admin-routes.ts';
import { fail } from './errors.ts';
import { userRoutes, type UserRoutesOptions } from './user-routes.ts';

export type TidyRoutesOptions = UserRoutesOptions;

/**
 * Fastify plugin serving Tidy under `/api/tidy`: the houses of the signed-in user, and the
 * catalogue, which administrators alone change.
 */
export async function tidyRoutes(
  fastify: FastifyInstance,
  { repository, images, authenticate }: TidyRoutesOptions,
): Promise<void> {
  fastify.setValidatorCompiler(validatorCompiler);
  fastify.setSerializerCompiler(serializerCompiler);
  fastify.setErrorHandler((error, _request, reply) => {
    if (hasZodFastifySchemaValidationErrors(error)) {
      return fail(reply, 400, 'INVALID_INPUT');
    }
    // The other errors are Fastify's to answer.
    throw error;
  });

  await fastify.register(userRoutes, { repository, images, authenticate, prefix: '/api/tidy' });
  await fastify.register(adminRoutes, { repository, authenticate, prefix: '/api/tidy/admin' });
}
