import { resolve } from 'node:path';

import { config } from 'dotenv';
import { defineConfig } from 'prisma/config';

// The workspace shares a single .env file (see .env.example at the root).
config({ path: resolve(import.meta.dirname, '../../../.env'), quiet: true });

/** Matches the PostgreSQL service of docker-compose.yml. */
const LOCAL_DATABASE_URL = 'postgresql://javel:javel@localhost:5432/javel';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    url: process.env['DATABASE_URL'] ?? LOCAL_DATABASE_URL,
  },
});
