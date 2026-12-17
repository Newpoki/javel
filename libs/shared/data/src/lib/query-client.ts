import { QueryClient } from '@tanstack/react-query';

const ONE_MINUTE = 60_000;

/** Creates the TanStack Query client shared by the whole application. */
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: ONE_MINUTE,
        retry: 1,
        refetchOnWindowFocus: false,
      },
    },
  });
}
