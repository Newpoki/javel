import { httpClient } from '@javel/shared-data';
import { useMutation } from '@tanstack/react-query';
import { z } from 'zod';

const socialSignInResponseSchema = z.object({
  url: z.url(),
  redirect: z.boolean(),
});

/**
 * The path to return to after signing in, taken from an untrusted value such
 * as the `redirect` query parameter: only a path of the current application is
 * kept, anything else (another site, a malformed value) gives `fallback`.
 */
export function safeRedirectPath(value: unknown, fallback = '/'): string {
  return typeof value === 'string' && /^\/(?![/\\])/u.test(value) ? value : fallback;
}

/**
 * Starts the Google sign-in flow and returns the URL to send the user to.
 * Google then brings the user back to `returnTo`, a path of the application
 * they are in: the auth endpoints may be served by another application.
 */
export async function startGoogleSignIn(returnTo: string): Promise<string> {
  const response = await httpClient.post<unknown>('/auth/sign-in/social', {
    provider: 'google',
    callbackURL: new URL(safeRedirectPath(returnTo), window.location.origin).href,
  });
  return socialSignInResponseSchema.parse(response.data).url;
}

/** Redirects the browser to Google's consent screen; mutate it with the path to return to. */
export function useSignInWithGoogle() {
  return useMutation({
    mutationFn: startGoogleSignIn,
    onSuccess: (url) => {
      window.location.assign(url);
    },
  });
}
