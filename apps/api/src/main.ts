import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

import { createPrismaAccountantRepository } from '@javel/accountant-api';
import { createAuth, prismaDatabase } from '@javel/auth-api';
import { createPrismaGroceryRepository } from '@javel/groceries-api';
import { createPrismaPortfolioRepository } from '@javel/portfolio-api';
import { createDiskImageStorage } from '@javel/shared-api';
import { createPrismaClient } from '@javel/shared-db';
import { createPrismaTidyRepository } from '@javel/tidy-api';

import { buildApp } from './app.ts';
import { parseEnv, webOrigins } from './env.ts';

// The workspace shares a single .env file (see .env.example at the root).
const workspaceRoot = resolve(import.meta.dirname, '../../..');
const envFile = resolve(workspaceRoot, '.env');
if (existsSync(envFile)) {
  process.loadEnvFile(envFile);
}

const env = parseEnv(process.env);
const prisma = createPrismaClient(env.DATABASE_URL);
const auth = createAuth({
  database: prismaDatabase(prisma),
  secret: env.BETTER_AUTH_SECRET,
  baseURL: env.BETTER_AUTH_URL,
  trustedOrigins: webOrigins(env),
  cookieDomain: env.AUTH_COOKIE_DOMAIN,
  adminEmails: env.ADMIN_EMAILS,
  google: { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET },
});

const app = await buildApp({
  env,
  auth,
  accountantRepository: createPrismaAccountantRepository(prisma),
  groceryRepository: createPrismaGroceryRepository(prisma),
  portfolioRepository: createPrismaPortfolioRepository(prisma),
  images: createDiskImageStorage(resolve(workspaceRoot, env.UPLOADS_DIR)),
  tidyRepository: createPrismaTidyRepository(prisma),
});
app.addHook('onClose', async () => {
  await prisma.$disconnect();
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    void app.close().then(() => process.exit(0));
  });
}

await app.listen({ host: env.HOST, port: env.PORT });
