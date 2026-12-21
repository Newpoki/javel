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

const absoluteUrl = (path: string) => new URL(safeRedirectPath(path), window.location.origin).href;

/**
 * Starts the Google sign-in flow and returns the URL to send the user to.
 * Google then brings the user back to `returnTo`, a path of the application
 * they are in: the auth endpoints may be served by another application.
 */
export async function startGoogleSignIn(returnTo: string): Promise<string> {
  const response = await httpClient.post<unknown>('/auth/sign-in/social', {
    provider: 'google',
    callbackURL: absoluteUrl(returnTo),
  });
  return socialSignInResponseSchema.parse(response.data).url;
}

/**
 * Asks the signed-in user to let Javel do more with their Google account, and returns the URL to
 * send them to. They come back to `returnTo`, with an `error` parameter if they refused.
 */
export async function startGoogleConsent({
  scope,
  returnTo,
}: {
  scope: string;
  returnTo: string;
}): Promise<string> {
  const response = await httpClient.post<unknown>('/auth/link-social', {
    provider: 'google',
    scopes: [scope],
    callbackURL: absoluteUrl(returnTo),
    errorCallbackURL: absoluteUrl(returnTo),
  });
  return socialSignInResponseSchema.parse(response.data).url;
}

/** Redirects the browser to Google for the user to grant a scope. */
export function useGoogleConsent() {
  return useMutation({
    mutationFn: startGoogleConsent,
    onSuccess: (url) => {
      window.location.assign(url);
    },
  });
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
