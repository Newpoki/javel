import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import { accountantRoutes, type AccountantRepository } from '@javel/accountant-api';
import {
  authRoutes,
  createAuthenticate,
  createGoogleAccessToken,
  type Auth,
} from '@javel/auth-api';
import { groceryRoutes, type GroceryRepository } from '@javel/groceries-api';
import { portfolioRoutes, type PortfolioRepository } from '@javel/portfolio-api';
import type { ImageStorage } from '@javel/shared-api';
import { tidyRoutes, type TidyRepository } from '@javel/tidy-api';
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
  accountantRepository: AccountantRepository;
  groceryRepository: GroceryRepository;
  portfolioRepository: PortfolioRepository;
  /** The images uploaded, whatever the application. */
  images: ImageStorage;
  tidyRepository: TidyRepository;
};

/** Builds the API server without starting it, so tests can inject requests. */
export async function buildApp({
  env,
  auth,
  accountantRepository,
  groceryRepository,
  portfolioRepository,
  images,
  tidyRepository,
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

  const authenticate = createAuthenticate(auth);
  await app.register(authRoutes, { auth });
  await app.register(accountantRoutes, {
    repository: accountantRepository,
    authenticate,
    googleAccessToken: createGoogleAccessToken(auth),
  });
  await app.register(groceryRoutes, {
    repository: groceryRepository,
    authenticate,
  });
  await app.register(portfolioRoutes, {
    repository: portfolioRepository,
    images,
    authenticate,
  });
  await app.register(tidyRoutes, { repository: tidyRepository, images, authenticate });

  app.get(
    '/api/health',
    { schema: { response: { 200: z.object({ status: z.literal('ok') }) } } },
    () => ({ status: 'ok' as const }),
  );

  return app;
}
