import type { PrismaClient } from '@javel/shared-db';
import { betterAuth, type DBAdapterInstance } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';

export type CreateAuthOptions = {
  /** Storage of users, sessions and accounts; see {@link prismaDatabase}. */
  database: DBAdapterInstance;
  /** Secret used to sign cookies and tokens (at least 32 characters). */
  secret: string;
  /** Public URL the web application is served from, the API being reachable under `/api`. */
  baseURL: string;
  /** Origins allowed to call the auth endpoints. */
  trustedOrigins: string[];
  google: {
    clientId: string;
    clientSecret: string;
  };
};

/** Creates the Better Auth instance: Google sign-in, sessions stored in the database. */
export function createAuth(options: CreateAuthOptions) {
  return betterAuth({
    database: options.database,
    secret: options.secret,
    baseURL: options.baseURL,
    basePath: '/api/auth',
    trustedOrigins: options.trustedOrigins,
    socialProviders: {
      google: {
        clientId: options.google.clientId,
        clientSecret: options.google.clientSecret,
        prompt: 'select_account',
      },
    },
  });
}

export type Auth = ReturnType<typeof createAuth>;

/** Stores Better Auth data in PostgreSQL through Prisma. */
export function prismaDatabase(prisma: PrismaClient): CreateAuthOptions['database'] {
  return prismaAdapter(prisma, { provider: 'postgresql' });
}
