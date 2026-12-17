import { mockSession } from '@javel/auth-data/mocks';
import { createQueryClient } from '@javel/shared-data';
import { isRedirect } from '@tanstack/react-router';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';

import { redirectSignedIn, requireSession, validateLoginSearch } from './guards.ts';

const server = setupServer();

beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
});
afterEach(() => {
  server.resetHandlers();
});
afterAll(() => {
  server.close();
});

function sessionIs(session: typeof mockSession | null) {
  server.use(http.get('/api/auth/get-session', () => HttpResponse.json(session)));
  return { queryClient: createQueryClient() };
}

async function thrown(promise: Promise<unknown>) {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  return undefined;
}

describe('requireSession', () => {
  it('sends visitors to the login page, remembering where they were heading', async () => {
    const error = await thrown(
      requireSession({ context: sessionIs(null), location: { href: '/lists/1?tab=a' } }),
    );

    expect(isRedirect(error) && error.options).toMatchObject({
      to: '/login',
      search: { redirect: '/lists/1?tab=a' },
    });
  });

  it('lets signed-in users through with their session', async () => {
    await expect(
      requireSession({ context: sessionIs(mockSession), location: { href: '/' } }),
    ).resolves.toEqual({ session: mockSession });
  });
});

/** Where `redirectSignedIn` sends a signed-in user asking for `redirect`. */
async function signedInRedirect(redirect: string | undefined) {
  const error = await thrown(
    redirectSignedIn({
      context: sessionIs(mockSession),
      search: redirect === undefined ? {} : { redirect },
    }),
  );
  return isRedirect(error) ? error.options.href : undefined;
}

describe('redirectSignedIn', () => {
  it('sends signed-in users where they were heading, inside the application only', async () => {
    expect(await signedInRedirect('/lists/1')).toBe('/lists/1');
    expect(await signedInRedirect('https://evil.example/')).toBe('/');
    expect(await signedInRedirect(undefined)).toBe('/');
  });

  it('lets visitors sign in', async () => {
    await expect(redirectSignedIn({ context: sessionIs(null), search: {} })).resolves.toBe(
      undefined,
    );
  });
});

describe('validateLoginSearch', () => {
  it('keeps a redirect path only', () => {
    expect(validateLoginSearch({ redirect: '/a', other: 1 })).toEqual({ redirect: '/a' });
    expect(validateLoginSearch({ redirect: 2 })).toEqual({});
  });
});
