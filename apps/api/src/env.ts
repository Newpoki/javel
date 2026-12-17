import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  HOST: z.string().min(1).default('localhost'),
  PORT: z.coerce.number().int().positive().default(3000),
  /** Origin of the web application, allowed by CORS. */
  WEB_ORIGIN: z.url().default('http://localhost:4200'),
  DATABASE_URL: z.url(),
  /** Secret signing session cookies; generate one with `openssl rand -base64 32`. */
  BETTER_AUTH_SECRET: z.string().min(32),
  /** Public URL of the web application, which proxies `/api` to this server. */
  BETTER_AUTH_URL: z.url().default('http://localhost:4200'),
  GOOGLE_CLIENT_ID: z.string().min(1),
  GOOGLE_CLIENT_SECRET: z.string().min(1),
});

export type Env = z.infer<typeof envSchema>;

/** Validates the environment variables, failing fast with a readable error. */
export function parseEnv(source: Record<string, string | undefined>): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    throw new Error(`Invalid environment variables:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}
