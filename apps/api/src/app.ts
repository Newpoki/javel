import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import { authRoutes, createAuthenticate, type Auth } from '@javel/auth-api';
import { groceryRoutes, type GroceryRepository } from '@javel/groceries-api';
import Fastify, { type FastifyInstance } from 'fastify';
import {
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from 'fastify-type-provider-zod';
import { z } from 'zod';

import { webOrigins, type Env } from './env.ts';

export type AppDependencies = {
  env: Env;
  auth: Auth;
  groceryRepository: GroceryRepository;
};

/** Builds the API server without starting it, so tests can inject requests. */
export async function buildApp({
  env,
  auth,
  groceryRepository,
}: AppDependencies): Promise<FastifyInstance> {
  const app = Fastify({
    // In production every request comes through the reverse proxy: trust its
    // X-Forwarded-* headers for the client's address and protocol.
    trustProxy: env.NODE_ENV === 'production',
    logger:
      env.NODE_ENV === 'test' ? false : { level: env.NODE_ENV === 'production' ? 'info' : 'debug' },
  }).withTypeProvider<ZodTypeProvider>();

  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  await app.register(helmet);
  await app.register(cors, { origin: webOrigins(env), credentials: true });

  await app.register(authRoutes, { auth });
  await app.register(groceryRoutes, {
    repository: groceryRepository,
    authenticate: createAuthenticate(auth),
  });

  app.get(
    '/api/health',
    { schema: { response: { 200: z.object({ status: z.literal('ok') }) } } },
    () => ({ status: 'ok' as const }),
  );

  return app;
}
