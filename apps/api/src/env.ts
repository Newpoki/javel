import { z } from 'zod';

/** A comma-separated list, e.g. `a, b`; empty items are ignored. */
const commaSeparated = z.string().transform((value) =>
  value
    .split(',')
    .map((entry) => entry.trim())
    .filter((entry) => entry !== ''),
);

/** Development servers of the web applications (hub, groceries, portfolio, SW Code). */
const DEV_WEB_ORIGINS = [4200, 4201, 4202, 4203].map((port) => `http://localhost:${String(port)}`);

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  HOST: z.string().min(1).default('localhost'),
  PORT: z.coerce.number().int().positive().default(3000),
  /** Origins of the web applications: allowed by CORS and as sign-in return addresses. */
  WEB_ORIGINS: commaSeparated.pipe(z.array(z.url())).default(DEV_WEB_ORIGINS),
  /**
   * Domain sharing the session between the applications, e.g. `.jasonsavelli.fr`;
   * unset in development, where every application is served from `localhost`.
   */
  AUTH_COOKIE_DOMAIN: z
    .string()
    .optional()
    .transform((value) => (value === '' ? undefined : value)),
  /** Emails of the users allowed into the admin areas. */
  ADMIN_EMAILS: commaSeparated.pipe(z.array(z.email())).default([]),
  DATABASE_URL: z.url(),
  /** Secret signing session cookies; generate one with `openssl rand -base64 32`. */
  BETTER_AUTH_SECRET: z.string().min(32),
  /**
   * Public URL of the application serving the auth endpoints (the hub), which
   * proxies `/api` to this server.
   */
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
