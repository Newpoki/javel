import {
  createMemoryHistory,
  createRootRouteWithContext,
  createRoute,
  Router,
  type AnyRoute,
  type RouteComponent,
} from '@tanstack/react-router';

import type { RouterContext } from './router-context.ts';

export type CreateTestRouterOptions = {
  context: RouterContext;
  /** Component of the root route, e.g. the layout under test. */
  root: RouteComponent;
  /** Paths of the pages, which render nothing; the root layout renders them. */
  pages?: readonly string[];
  /** Where the router starts. */
  path?: string;
};

/** A minimal router for testing shared components that link to the usual pages. */
export function createTestRouter({
  context,
  root,
  pages = ['/', '/login', '/settings'],
  path = '/',
}: CreateTestRouterOptions): Router<AnyRoute> {
  const rootRoute = createRootRouteWithContext<RouterContext>()({ component: root });
  const children = pages.map((page) =>
    createRoute({ getParentRoute: () => rootRoute, path: page, component: () => null }),
  );
  return new Router({
    routeTree: rootRoute.addChildren(children),
    context,
    history: createMemoryHistory({ initialEntries: [path] }),
  });
}
