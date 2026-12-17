import { memoryAdapter } from 'better-auth/adapters/memory';
import Fastify, { type FastifyInstance } from 'fastify';

import { authRoutes } from './auth-routes.ts';
import { createAuth } from './create-auth.ts';

let app: FastifyInstance;

beforeEach(async () => {
  const auth = createAuth({
    database: memoryAdapter({ user: [], session: [], account: [], verification: [] }),
    secret: 'test-secret-with-at-least-32-characters!',
    baseURL: 'http://localhost:4200',
    trustedOrigins: ['http://localhost:4200'],
    google: { clientId: 'google-client-id', clientSecret: 'google-client-secret' },
  });
  app = Fastify();
  await app.register(authRoutes, { auth });
});

afterEach(async () => {
  await app.close();
});

describe('auth routes', () => {
  it('has no session without a session cookie', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/auth/get-session' });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toBeNull();
  });

  it('starts the Google sign-in flow', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/auth/sign-in/social',
      headers: { origin: 'http://localhost:4200' },
      payload: { provider: 'google', callbackURL: '/dashboard' },
    });

    expect(response.statusCode).toBe(200);
    const body = response.json<{ url: string; redirect: boolean }>();
    expect(body.redirect).toBe(true);
    const googleUrl = new URL(body.url);
    expect(googleUrl.origin).toBe('https://accounts.google.com');
    expect(googleUrl.searchParams.get('client_id')).toBe('google-client-id');
    expect(googleUrl.searchParams.get('redirect_uri')).toBe(
      'http://localhost:4200/api/auth/callback/google',
    );
    expect(response.headers['set-cookie']).toBeDefined();
  });
});
