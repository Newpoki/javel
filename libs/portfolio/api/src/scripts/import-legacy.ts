import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';

import { createPrismaClient } from '@javel/shared-db';

import { createDiskImageStorage } from '../lib/image-storage.ts';
import { importLegacy } from '../lib/legacy-import.ts';
import { createPrismaPortfolioRepository } from '../lib/prisma-repository.ts';

/**
 * Copies the content of the previous portfolio, running at `--url`, into the
 * database and the uploads folder of the .env file. To be removed once done.
 */
const { values } = parseArgs({
  options: { url: { type: 'string', default: 'http://localhost:3000' } },
});

const workspaceRoot = resolve(import.meta.dirname, '../../../../..');
const envFile = resolve(workspaceRoot, '.env');
if (existsSync(envFile)) {
  process.loadEnvFile(envFile);
}
const databaseUrl = process.env['DATABASE_URL'];
if (databaseUrl === undefined) {
  throw new Error('DATABASE_URL is missing: see .env.example');
}

const prisma = createPrismaClient(databaseUrl);
try {
  const failures = await importLegacy({
    url: values.url,
    repository: createPrismaPortfolioRepository(prisma),
    images: createDiskImageStorage(resolve(workspaceRoot, process.env['UPLOADS_DIR'] ?? 'uploads')),
    log: (line) => {
      process.stdout.write(`${line}\n`);
    },
  });
  process.exitCode = failures === 0 ? 0 : 1;
} finally {
  await prisma.$disconnect();
}
