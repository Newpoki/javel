import { fromNodeHeaders } from 'better-auth/node';
import type { FastifyRequest } from 'fastify';

/** The signed-in user making a request, as far as other APIs need to know. */
export type AuthenticatedUser = {
  id: string;
  /** Whether the user may enter the admin areas. */
  isAdmin: boolean;
};

/** Resolves the signed-in user of a request; `null` when nobody is signed in. */
export type Authenticate = (request: FastifyRequest) => Promise<AuthenticatedUser | null>;

/** The part of the Better Auth instance that reads the session of a request. */
export type SessionReader = {
  api: {
    getSession: (context: {
      headers: Headers;
    }) => Promise<{ user: { id: string; isAdmin?: boolean } } | null>;
  };
};

/** Creates an {@link Authenticate} function reading the Better Auth session cookie. */
export function createAuthenticate(auth: SessionReader): Authenticate {
  return async (request) => {
    const session = await auth.api.getSession({ headers: fromNodeHeaders(request.headers) });
    return session === null
      ? null
      : { id: session.user.id, isAdmin: session.user.isAdmin === true };
  };
}
