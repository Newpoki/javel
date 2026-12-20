import { fromNodeHeaders } from 'better-auth/node';
import type { FastifyRequest } from 'fastify';

/**
 * Gives a token to call Google as the user of a request; `null` when they have to go through
 * Google again, to grant `scope` or because their token has expired.
 */
export type GoogleAccessToken = (request: FastifyRequest, scope: string) => Promise<string | null>;

/** The part of the Better Auth instance that reads the accounts users signed in with. */
export type LinkedAccountsReader = {
  api: {
    listUserAccounts: (context: {
      headers: Headers;
    }) => Promise<{ id: string; providerId: string; scopes: string[] }[]>;
    getAccessToken: (context: {
      headers: Headers;
      body: { accountId: string };
    }) => Promise<{ accessToken: string; accessTokenExpiresAt?: Date | undefined }>;
  };
};

/** Time left for a token to be used, in milliseconds. */
const MIN_LIFETIME = 60_000;

/** Creates a {@link GoogleAccessToken} function; tokens never leave the server. */
export function createGoogleAccessToken(auth: LinkedAccountsReader): GoogleAccessToken {
  return async (request, scope) => {
    const headers = fromNodeHeaders(request.headers);
    const accounts = await auth.api.listUserAccounts({ headers });
    const account = accounts.find(
      ({ providerId, scopes }) => providerId === 'google' && scopes.includes(scope),
    );
    if (account === undefined) {
      return null;
    }
    const { accessToken, accessTokenExpiresAt } = await auth.api.getAccessToken({
      headers,
      body: { accountId: account.id },
    });
    const isExpired =
      accessTokenExpiresAt !== undefined &&
      accessTokenExpiresAt.getTime() < Date.now() + MIN_LIFETIME;
    return accessToken === '' || isExpired ? null : accessToken;
  };
}
