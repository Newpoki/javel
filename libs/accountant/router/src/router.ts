import {
  createAppRouter as createRouter,
  type CreateAppRouterOptions,
  type RouteIds,
  type RouterContext,
} from '@javel/shared-router';

import { routeTree } from './route-tree.gen.ts';

export type { CreateAppRouterOptions };

/** Creates the Accountant router; the application attaches the page components (see `apps/accountant`). */
export function createAppRouter(context: RouterContext, options: CreateAppRouterOptions = {}) {
  return createRouter(routeTree, context, { pageTransitions: true, ...options });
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
