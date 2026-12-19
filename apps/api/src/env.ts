import { z } from 'zod';

/** A comma-separated list, e.g. `a, b`; empty items are ignored. */
const commaSeparated = z.string().transform((value) =>
  value
    .split(',')
    .map((entry) => entry.trim())
    .filter((entry) => entry !== ''),
);

/**
 * Origin of a web application, e.g. `https://groceries.example.com`, defaulting
 * to its development server. A trailing slash or path is dropped: browsers send
 * the bare origin.
 */
const webOrigin = (devPort: number) =>
  z
    .url()
    .transform((value) => new URL(value).origin)
    .default(`http://localhost:${String(devPort)}`);

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  HOST: z.string().min(1).default('localhost'),
  PORT: z.coerce.number().int().positive().default(3000),
  /** Origins of the web applications: allowed by CORS and as sign-in return addresses. */
  WEB_ORIGIN_HUB: webOrigin(4200),
  WEB_ORIGIN_GROCERIES: webOrigin(4201),
  WEB_ORIGIN_PORTFOLIO: webOrigin(4202),
  WEB_ORIGIN_ACCOUNTANT: webOrigin(4203),
  WEB_ORIGIN_TIDY: webOrigin(4204),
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
  /** Folder of the uploaded images; a relative path starts at the root of the workspace. */
  UPLOADS_DIR: z.string().min(1).default('uploads'),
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

/** Origins of every web application, allowed by CORS and as sign-in return addresses. */
export function webOrigins(env: Env): string[] {
  return [
    env.WEB_ORIGIN_HUB,
    env.WEB_ORIGIN_GROCERIES,
    env.WEB_ORIGIN_PORTFOLIO,
    env.WEB_ORIGIN_ACCOUNTANT,
    env.WEB_ORIGIN_TIDY,
  ];
}

/** Validates the environment variables, failing fast with a readable error. */
export function parseEnv(source: Record<string, string | undefined>): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    throw new Error(`Invalid environment variables:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}
