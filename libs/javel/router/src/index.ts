// The TanStack Router API is re-exported from here so that every import goes
// through this package, which registers the application's route tree: links,
// navigation and route APIs are then type-checked against the real routes.
export {
  createMemoryHistory,
  getRouteApi,
  lazyRouteComponent,
  Link,
  Outlet,
  redirect,
  RouterProvider,
  useNavigate,
  useRouter,
  useRouterState,
  type ErrorComponentProps,
  type LinkProps,
  type RouteComponent,
} from '@tanstack/react-router';

export {
  createAppRouter,
  type AppRouter,
  type CreateAppRouterOptions,
  type RouterIds,
} from './router.ts';
export type { RouterContext } from './router-context.ts';
