import { createRouter, type RouteIds, type RouterHistory } from '@tanstack/react-router';

import { routeTree } from './route-tree.gen.ts';
import type { RouterContext } from './router-context.ts';

export type CreateAppRouterOptions = {
  /** Defaults to the browser history; tests pass a memory history. */
  history?: RouterHistory;
};

/**
 * Creates the Javel router.
 *
 * Routes only declare navigation logic (guards, loaders, search params); the
 * application attaches the page components to them (see `apps/javel`).
 */
export function createAppRouter(context: RouterContext, options: CreateAppRouterOptions = {}) {
  return createRouter({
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
}

export type AppRouter = ReturnType<typeof createAppRouter>;

/** Identifier of every route of the application. */
export type RouterIds = RouteIds<AppRouter['routeTree']>;

declare module '@tanstack/react-router' {
  // oxlint-disable-next-line typescript/consistent-type-definitions -- module augmentation requires an interface.
  interface Register {
    router: AppRouter;
  }
}
