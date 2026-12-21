import { setupServer } from 'msw/node';

import { authHandlers, mockSession } from '../mocks/handlers.ts';
import { fetchSession } from './session.ts';
import { safeRedirectPath, startGoogleConsent, startGoogleSignIn } from './sign-in.ts';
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

describe('safeRedirectPath', () => {
  it.each([
    ['/lists/1?tab=a', '/lists/1?tab=a'],
    ['https://evil.example/', '/'],
    ['//evil.example/', '/'],
    ['/\\evil.example', '/'],
    ['lists', '/'],
    [undefined, '/'],
  ])('keeps %s as %s', (value, expected) => {
    expect(safeRedirectPath(value)).toBe(expected);
  });
});

describe('auth API', () => {
  it('has no session before signing in', async () => {
    await expect(fetchSession()).resolves.toBeNull();
  });

  it('signs in with Google, then exposes the session, then signs out', async () => {
    await expect(startGoogleSignIn('/lists?page=2')).resolves.toBe(
      `${location.origin}/lists?page=2`,
    );
    await expect(fetchSession()).resolves.toEqual(mockSession);

    await signOut();

    await expect(fetchSession()).resolves.toBeNull();
  });

  it('asks Google for more, then comes back to the same page', async () => {
    const consent = { scope: 'drive.file', returnTo: '/accounts/1?export=a' };
    await expect(startGoogleConsent(consent)).resolves.toBe(
      `${location.origin}/accounts/1?export=a`,
    );
    await expect(
      startGoogleConsent({ scope: 'drive.file', returnTo: 'https://evil.example/' }),
    ).resolves.toBe(`${location.origin}/`);
  });
});
