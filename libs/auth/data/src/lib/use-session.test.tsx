import { createQueryClient, QueryClientProvider } from '@javel/shared-data';
import { renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';

import { mockSession } from '../mocks/handlers.ts';
import { sessionQueryOptions, useSession } from './session.ts';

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
