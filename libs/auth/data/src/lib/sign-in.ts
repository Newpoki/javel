import { httpClient } from '@javel/shared-data';
import { useMutation } from '@tanstack/react-query';
import { z } from 'zod';

const socialSignInResponseSchema = z.object({
  url: z.url(),
  redirect: z.boolean(),
});

/** Page the user lands on once Google has authenticated them. */
export const SIGN_IN_CALLBACK_PATH = '/dashboard';

/** Starts the Google sign-in flow and returns the URL to send the user to. */
export async function startGoogleSignIn(): Promise<string> {
  const response = await httpClient.post<unknown>('/auth/sign-in/social', {
    provider: 'google',
    callbackURL: SIGN_IN_CALLBACK_PATH,
  });
  return socialSignInResponseSchema.parse(response.data).url;
}

/** Redirects the browser to Google's consent screen. */
export function useSignInWithGoogle() {
  return useMutation({
    mutationFn: startGoogleSignIn,
    onSuccess: (url) => {
      window.location.assign(url);
    },
  });
}
