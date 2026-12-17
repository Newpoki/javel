import { createQueryClient, QueryClientProvider } from '@javel/shared-data';
import { renderHook } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import type { ReactNode } from 'react';

import { mockSession } from '../mocks/handlers.ts';
import { sessionQueryOptions, useSession, useSessionState } from './session.ts';

function wrapperWith(session: typeof mockSession | null) {
  const queryClient = createQueryClient();
  queryClient.setQueryData(sessionQueryOptions.queryKey, session);
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}

describe('useSession', () => {
  it('returns the cached session', () => {
    const { result } = renderHook(() => useSession(), { wrapper: wrapperWith(mockSession) });

    expect(result.current).toEqual(mockSession);
  });

  it('returns null when nobody is signed in', () => {
    const { result } = renderHook(() => useSession(), { wrapper: wrapperWith(null) });

    expect(result.current).toBeNull();
  });
});

describe('useSessionState', () => {
  const server = setupServer(
    http.get('/api/auth/get-session', async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
      return HttpResponse.json(null);
    }),
  );
  beforeAll(() => {
    server.listen({ onUnhandledFrame: 'error' });
  });
  afterAll(() => {
    server.close();
  });

  it('tells a loading session apart from a signed-out user', async () => {
    const queryClient = createQueryClient();
    const { result } = renderHook(() => useSessionState(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
      ),
    });

    expect(result.current).toEqual({ isPending: true, session: null });
    await vi.waitFor(() => {
      expect(result.current).toEqual({ isPending: false, session: null });
    });
  });
});
