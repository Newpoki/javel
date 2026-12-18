import { fromNodeHeaders } from 'better-auth/node';
import type { FastifyRequest } from 'fastify';

/** The signed-in user making a request, as far as other APIs need to know. */
export type AuthenticatedUser = {
  id: string;
  /** Their email, in lower case; null when nothing proves that it is theirs. */
  email: string | null;
  /** Whether the user may enter the admin areas. */
  isAdmin: boolean;
};

/** Resolves the signed-in user of a request; `null` when nobody is signed in. */
export type Authenticate = (request: FastifyRequest) => Promise<AuthenticatedUser | null>;

/** The part of the Better Auth instance that reads the session of a request. */
export type SessionReader = {
  api: {
    getSession: (context: { headers: Headers }) => Promise<{
      user: { id: string; email: string; emailVerified: boolean; isAdmin?: boolean };
    } | null>;
  };
};

/** Creates an {@link Authenticate} function reading the Better Auth session cookie. */
export function createAuthenticate(auth: SessionReader): Authenticate {
  return async (request) => {
    const session = await auth.api.getSession({ headers: fromNodeHeaders(request.headers) });
    if (session === null) {
      return null;
    }
    const { id, email, emailVerified, isAdmin } = session.user;
    return {
      id,
      email: emailVerified ? email.toLowerCase() : null,
      isAdmin: isAdmin === true,
    };
  };
}
