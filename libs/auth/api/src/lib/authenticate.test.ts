import { memoryAdapter } from 'better-auth/adapters/memory';
import Fastify from 'fastify';

import { createAuthenticate, type SessionReader } from './authenticate.ts';
import { createAuth } from './create-auth.ts';

async function whoAmI(auth: SessionReader, headers: Record<string, string> = {}) {
  const app = Fastify();
  const authenticate = createAuthenticate(auth);
  app.get('/me', async (request) => ({ user: await authenticate(request) }));

  const response = await app.inject({ method: 'GET', url: '/me', headers });
  await app.close();
  return response.json<{ user: unknown }>().user;
}

describe('createAuthenticate', () => {
  it('finds nobody without a session cookie', async () => {
    const auth = createAuth({
      database: memoryAdapter({ user: [], session: [], account: [], verification: [] }),
      secret: 'test-secret-with-at-least-32-characters!',
      baseURL: 'http://localhost:4200',
      trustedOrigins: ['http://localhost:4200'],
      google: { clientId: 'google-client-id', clientSecret: 'google-client-secret' },
    });

    expect(await whoAmI(auth)).toBeNull();
  });

  it('returns the user of the session read from the request headers', async () => {
    const getSession = vi.fn<SessionReader['api']['getSession']>(async ({ headers }) =>
      headers.get('cookie') === 'session=valid' ? { user: { id: 'user-1', isAdmin: true } } : null,
    );

    expect(await whoAmI({ api: { getSession } }, { cookie: 'session=valid' })).toEqual({
      id: 'user-1',
      isAdmin: true,
    });
  });
});
