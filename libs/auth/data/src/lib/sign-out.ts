import { httpClient } from '@javel/shared-data';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { sessionQueryOptions } from './session.ts';

export async function signOut(): Promise<void> {
  await httpClient.post('/auth/sign-out');
}

/** Signs the user out and forgets the cached session. */
export function useSignOut() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: signOut,
    onSuccess: () => {
      queryClient.setQueryData(sessionQueryOptions.queryKey, null);
    },
  });
}
