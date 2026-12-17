import { setupServer } from 'msw/node';

import { authHandlers, mockSession } from '../mocks/handlers.ts';
import { fetchSession } from './session.ts';
import { startGoogleSignIn } from './sign-in.ts';
import { signOut } from './sign-out.ts';

const server = setupServer(...authHandlers);

beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
});
afterEach(() => {
  server.resetHandlers();
  sessionStorage.clear();
});
afterAll(() => {
  server.close();
});

describe('auth API', () => {
  it('has no session before signing in', async () => {
    await expect(fetchSession()).resolves.toBeNull();
  });

  it('signs in with Google, then exposes the session, then signs out', async () => {
    await expect(startGoogleSignIn()).resolves.toBe(`${location.origin}/dashboard`);
    await expect(fetchSession()).resolves.toEqual(mockSession);

    await signOut();

    await expect(fetchSession()).resolves.toBeNull();
  });
});
