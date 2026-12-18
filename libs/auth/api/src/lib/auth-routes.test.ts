import { memoryAdapter } from 'better-auth/adapters/memory';
import { makeSignature } from 'better-auth/crypto';
import Fastify, { type FastifyInstance } from 'fastify';

import { authRoutes } from './auth-routes.ts';
import { createAuth, type Auth, type CreateAuthOptions } from './create-auth.ts';

const SECRET = 'test-secret-with-at-least-32-characters!';

let app: FastifyInstance;
let auth: Auth;

async function serve(options: Partial<CreateAuthOptions> = {}) {
  auth = createAuth({
    database: memoryAdapter({ user: [], session: [], account: [], verification: [] }),
    secret: SECRET,
    baseURL: 'http://localhost:4200',
    trustedOrigins: ['http://localhost:4200', 'http://localhost:4201'],
    adminEmails: ['Ada@Example.com'],
    google: { clientId: 'google-client-id', clientSecret: 'google-client-secret' },
    ...options,
  });
  app = Fastify();
  await app.register(authRoutes, { auth });
}

/** Signs `email` in directly in the database; returns the session cookie. */
async function sessionCookieOf(email: string, emailVerified = true) {
  const context = await auth.$context;
  const user = await context.internalAdapter.createUser(
    { email, name: email, emailVerified },
    { method: 'admin' },
  );
  const session = await context.internalAdapter.createSession(user.id, false);
  const signed = `${session.token}.${await makeSignature(session.token, SECRET)}`;
  return `${context.authCookies.sessionToken.name}=${signed}`;
}

async function userOf(email: string, emailVerified = true) {
  const response = await app.inject({
    method: 'GET',
    url: '/api/auth/get-session',
    headers: { cookie: await sessionCookieOf(email, emailVerified) },
  });
  return response.json<{ user: { email: string; isAdmin: boolean } }>().user;
}

beforeEach(async () => {
  await serve();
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

  it('tells whether the signed-in user is an admin', async () => {
    expect(await userOf('ada@example.com')).toMatchObject({ isAdmin: true });
    expect(await userOf('grace@example.com')).toMatchObject({ isAdmin: false });
  });

  it('does not trust an unverified email', async () => {
    expect(await userOf('ada@example.com', false)).toMatchObject({ isAdmin: false });
  });

  it('shares its cookies with the subdomains of the cookie domain', async () => {
    await app.close();
    await serve({
      baseURL: 'https://example.com',
      trustedOrigins: ['https://example.com', 'https://groceries.example.com'],
      cookieDomain: '.example.com',
    });

    const response = await app.inject({
      method: 'POST',
      url: '/api/auth/sign-in/social',
      headers: { origin: 'https://groceries.example.com' },
      payload: { provider: 'google', callbackURL: 'https://groceries.example.com/' },
    });

    expect(response.statusCode).toBe(200);
    expect(String(response.headers['set-cookie'])).toMatch(/Domain=\.?example\.com/iu);
  });
});
