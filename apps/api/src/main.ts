import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

import { buildApp } from './app.ts';
import { parseEnv } from './env.ts';

// The workspace shares a single .env file (see .env.example at the root).
const envFile = resolve(import.meta.dirname, '../../../.env');
if (existsSync(envFile)) {
  process.loadEnvFile(envFile);
}

const env = parseEnv(process.env);
const app = await buildApp(env);

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    void app.close().then(() => process.exit(0));
  });
}

await app.listen({ host: env.HOST, port: env.PORT });
