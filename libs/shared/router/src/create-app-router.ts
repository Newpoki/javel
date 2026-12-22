import { Router, type AnyRoute, type RouterHistory } from '@tanstack/react-router';

import { enablePageTransitions } from './page-transitions.ts';
import type { RouterContext } from './router-context.ts';

export type CreateAppRouterOptions = {
  /** Defaults to the browser history; tests pass a memory history. */
  history?: RouterHistory;
  /** Slides pages over one another on phones and tablets, as native applications do. */
  pageTransitions?: boolean;
};

/**
 * Creates the router of an application from its route tree, with the
 * behaviour every application shares.
 *
 * Routes only declare navigation logic (guards, loaders, search params); the
 * application attaches the page components to them.
 */
export function createAppRouter<TRouteTree extends AnyRoute>(
  routeTree: TRouteTree,
  context: RouterContext,
  { pageTransitions = false, ...options }: CreateAppRouterOptions = {},
): Router<TRouteTree> {
  // `new Router` rather than `createRouter`, whose declared return type lives
  // in a package the applications do not depend on.
  const router = new Router({
    routeTree,
    context,
    ...options,
    defaultPreload: 'intent',
    // Quick loads keep the current page; slower ones show the page's skeleton,
    // long enough not to flash.
    defaultPendingMs: 150,
    defaultPendingMinMs: 300,
    // Loaders read from TanStack Query, which handles caching itself.
    defaultPreloadStaleTime: 0,
    scrollRestoration: true,
  });
  if (pageTransitions) {
    enablePageTransitions(router);
  }
  return router;
}
