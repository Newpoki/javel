import { createInMemoryAccountant } from '@javel/accountant-utils/testing';
import { createAuth } from '@javel/auth-api';
import { createInMemoryGroceryRepository } from '@javel/groceries-api';
import { createInMemoryPortfolioRepository } from '@javel/portfolio-api';
import { createInMemoryImageStorage } from '@javel/shared-api';
import { createInMemoryTidy } from '@javel/tidy-utils/testing';
import { memoryAdapter } from 'better-auth/adapters/memory';

import type { AppDependencies } from './app.ts';
import { parseEnv, webOrigins } from './env.ts';

/** Environment variables required by the API, with test values. */
export const TEST_ENV_VARIABLES = {
  NODE_ENV: 'test',
  DATABASE_URL: 'postgresql://javel:javel@localhost:5432/javel',
  BETTER_AUTH_SECRET: 'test-secret-with-at-least-32-characters!',
  GOOGLE_CLIENT_ID: 'google-client-id',
  GOOGLE_CLIENT_SECRET: 'google-client-secret',
};

/** Dependencies of the API for tests: every piece of data is kept in memory. */
export function createTestDependencies(): AppDependencies {
  const env = parseEnv(TEST_ENV_VARIABLES);
  const auth = createAuth({
    database: memoryAdapter({ user: [], session: [], account: [], verification: [] }),
    secret: env.BETTER_AUTH_SECRET,
    baseURL: env.BETTER_AUTH_URL,
    trustedOrigins: webOrigins(env),
    cookieDomain: env.AUTH_COOKIE_DOMAIN,
    adminEmails: env.ADMIN_EMAILS,
    google: { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET },
  });
  return {
    env,
    auth,
    accountantRepository: createInMemoryAccountant(),
    groceryRepository: createInMemoryGroceryRepository(),
    portfolioRepository: createInMemoryPortfolioRepository(),
    images: createInMemoryImageStorage(),
    tidyRepository: createInMemoryTidy(),
  };
}
