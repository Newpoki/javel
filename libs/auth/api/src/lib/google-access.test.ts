import Fastify from 'fastify';

import type { createAuth } from './create-auth.ts';
import { createGoogleAccessToken, type LinkedAccountsReader } from './google-access.ts';

const SCOPE = 'https://www.googleapis.com/auth/drive.file';

async function tokenFrom(auth: LinkedAccountsReader) {
  const app = Fastify();
  const googleAccessToken = createGoogleAccessToken(auth);
  app.get('/token', async (request) => ({ token: await googleAccessToken(request, SCOPE) }));

  const response = await app.inject({
    method: 'GET',
    url: '/token',
    headers: { cookie: 'session=valid' },
  });
  await app.close();
  return response.json<{ token: string | null }>().token;
}

function readerOf(scopes: string[], expiresIn: number): LinkedAccountsReader {
  return {
    api: {
      listUserAccounts: async ({ headers }) =>
        headers.get('cookie') === 'session=valid'
          ? [{ id: 'google-account', providerId: 'google', scopes }]
          : [],
      getAccessToken: async ({ body }) => ({
        accessToken: `token-of-${body.accountId}`,
        accessTokenExpiresAt: new Date(Date.now() + expiresIn),
      }),
    },
  };
}

describe('createGoogleAccessToken', () => {
  it('reads the accounts of Better Auth', () => {
    expectTypeOf<ReturnType<typeof createAuth>>().toExtend<LinkedAccountsReader>();
  });

  it('gives the token of the Google account that granted the scope', async () => {
    expect(await tokenFrom(readerOf(['openid', SCOPE], 3_600_000))).toBe('token-of-google-account');
  });

  it('gives nothing without the scope, nor once the token has expired', async () => {
    expect(await tokenFrom(readerOf(['openid'], 3_600_000))).toBeNull();
    expect(await tokenFrom(readerOf(['openid', SCOPE], 10_000))).toBeNull();
  });
});
