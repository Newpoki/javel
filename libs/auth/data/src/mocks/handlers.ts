import { http, HttpResponse } from 'msw';
import { z } from 'zod';

import type { Session } from '../lib/session.ts';

const SIGNED_IN_KEY = 'javel.mocks.signed-in';

const signInBodySchema = z.object({ callbackURL: z.string() });

/** Fake user returned by the mocked API. */
export const mockSession = {
  user: {
    id: 'mock-user',
    name: 'Ada Lovelace',
    email: 'ada@example.com',
    image: null,
    isAdmin: false,
  },
  session: {
    id: 'mock-session',
    expiresAt: new Date('2099-01-01T00:00:00.000Z'),
  },
} satisfies NonNullable<Session>;

/** Fake user allowed into the admin areas. */
export const mockAdminSession = {
  ...mockSession,
  user: { ...mockSession.user, isAdmin: true },
} satisfies NonNullable<Session>;

/**
 * Mocks of the auth API, for tests only (MSW `setupServer`). Signing in flips
 * a flag in session storage, so later session requests return `mockSession`.
 */
export const authHandlers = [
  http.get('/api/auth/get-session', () =>
    HttpResponse.json(sessionStorage.getItem(SIGNED_IN_KEY) === null ? null : mockSession),
  ),

  http.post('/api/auth/sign-in/social', async ({ request }) => {
    const body = signInBodySchema.safeParse(await request.json());
    const callbackURL = body.success ? body.data.callbackURL : '/';
    sessionStorage.setItem(SIGNED_IN_KEY, 'true');
    // Google's consent screen is skipped: the user goes straight to the callback page.
    return HttpResponse.json({ url: new URL(callbackURL, location.origin).href, redirect: true });
  }),

  http.post('/api/auth/link-social', async ({ request }) => {
    const { callbackURL } = signInBodySchema.parse(await request.json());
    return HttpResponse.json({ url: callbackURL, redirect: true });
  }),

  http.post('/api/auth/sign-out', () => {
    sessionStorage.removeItem(SIGNED_IN_KEY);
    return HttpResponse.json({ success: true });
  }),
];
