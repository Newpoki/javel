import type { PrismaClient } from '@javel/shared-db';
import { betterAuth, type DBAdapterInstance } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { customSession } from 'better-auth/plugins/custom-session';
// Lets the declaration of `createAuth` name the zod types of Better Auth's endpoints.
// oxlint-disable-next-line import/no-empty-named-blocks, unicorn/require-module-specifiers -- type-only reference.
import type {} from 'zod/v4/core';

export type CreateAuthOptions = {
  /** Storage of users, sessions and accounts; see {@link prismaDatabase}. */
  database: DBAdapterInstance;
  /** Secret used to sign cookies and tokens (at least 32 characters). */
  secret: string;
  /**
   * Public URL serving the auth endpoints under `/api/auth`: the Google
   * redirect URI is `<baseURL>/api/auth/callback/google`.
   */
  baseURL: string;
  /** Origins of the web applications, allowed to call the auth endpoints and to be returned to. */
  trustedOrigins: readonly string[];
  /**
   * Domain sharing the session between the applications, e.g. `.example.com`
   * for `a.example.com` and `b.example.com`. Without it, cookies stay on the
   * host serving them, which is enough on `localhost` whatever the port.
   */
  cookieDomain?: string | undefined;
  /** Emails of the users allowed into the admin areas (compared case-insensitively). */
  adminEmails?: readonly string[];
  google: {
    clientId: string;
    clientSecret: string;
  };
};

/**
 * Creates the Better Auth instance: Google sign-in, sessions stored in the
 * database and shared by the applications, users flagged `isAdmin`.
 */
export function createAuth(options: CreateAuthOptions) {
  const admins = new Set((options.adminEmails ?? []).map((email) => email.toLowerCase()));

  return betterAuth({
    database: options.database,
    secret: options.secret,
    baseURL: options.baseURL,
    basePath: '/api/auth',
    trustedOrigins: [...options.trustedOrigins],
    socialProviders: {
      google: {
        clientId: options.google.clientId,
        clientSecret: options.google.clientSecret,
        prompt: 'select_account',
      },
    },
    ...(options.cookieDomain === undefined
      ? {}
      : {
          advanced: {
            crossSubDomainCookies: { enabled: true, domain: options.cookieDomain },
          },
        }),
    plugins: [
      customSession(async ({ user, session }) => ({
        user: {
          ...user,
          // An unverified address proves nothing about who signed in.
          isAdmin: user.emailVerified && admins.has(user.email.toLowerCase()),
        },
        session,
      })),
    ],
  });
}

export type Auth = ReturnType<typeof createAuth>;

/** Stores Better Auth data in PostgreSQL through Prisma. */
export function prismaDatabase(prisma: PrismaClient): CreateAuthOptions['database'] {
  return prismaAdapter(prisma, { provider: 'postgresql' });
}
