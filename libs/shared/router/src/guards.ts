import { safeRedirectPath, sessionQueryOptions, type Session } from '@javel/auth-data';
import { redirect } from '@tanstack/react-router';

import type { RouterContext } from './router-context.ts';

type GuardOptions = {
  context: RouterContext;
  location: { href: string };
};

/**
 * `beforeLoad` of the routes requiring a signed-in user: sends visitors to the
 * login page, which brings them back here once signed in.
 */
export async function requireSession({
  context,
  location,
}: GuardOptions): Promise<{ session: NonNullable<Session> }> {
  const session = await context.queryClient.ensureQueryData(sessionQueryOptions);
  if (session === null) {
    throw redirect({ to: '/login', search: { redirect: location.href } });
  }
  return { session };
}

/** Thrown by {@link requireAdmin}: the user is signed in, but is not an administrator. */
export class ForbiddenError extends Error {
  constructor() {
    super('Reserved for administrators');
    this.name = 'ForbiddenError';
  }
}

/**
 * `beforeLoad` of the admin areas. Visitors go to the login page; for other users
 * it throws a {@link ForbiddenError}, so neither the loaders nor the pages below
 * run. The API makes the same check on its own, on every call.
 */
export async function requireAdmin(
  options: GuardOptions,
): Promise<{ session: NonNullable<Session> }> {
  const { session } = await requireSession(options);
  if (!session.user.isAdmin) {
    throw new ForbiddenError();
  }
  return { session };
}

/** Search params of the login page: where to go once signed in. */
export type LoginSearch = {
  redirect?: string;
};

/** `validateSearch` of the login page. */
export function validateLoginSearch(search: Record<string, unknown>): LoginSearch {
  return typeof search['redirect'] === 'string' ? { redirect: search['redirect'] } : {};
}

/** `beforeLoad` of the login page: a signed-in user goes straight where they were heading. */
export async function redirectSignedIn({
  context,
  search,
}: {
  context: RouterContext;
  search: LoginSearch;
}): Promise<void> {
  const session = await context.queryClient.ensureQueryData(sessionQueryOptions);
  if (session !== null) {
    throw redirect({ href: safeRedirectPath(search.redirect) });
  }
}
