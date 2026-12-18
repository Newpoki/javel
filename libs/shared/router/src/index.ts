// The TanStack Router API is re-exported from here: shared libraries import it
// from this package, applications from their router library, which registers
// their route tree so that links are type-checked against their real routes.
export {
  createMemoryHistory,
  getRouteApi,
  lazyRouteComponent,
  Link,
  notFound,
  Outlet,
  redirect,
  RouterProvider,
  useNavigate,
  useRouter,
  useRouterState,
  useSearch,
  type AnyRouter,
  type ErrorComponentProps,
  type LinkProps,
  type RouteComponent,
  type RouteIds,
} from '@tanstack/react-router';

export { createAppRouter, type CreateAppRouterOptions } from './create-app-router.ts';
export {
  ForbiddenError,
  redirectSignedIn,
  requireAdmin,
  requireSession,
  validateLoginSearch,
  type LoginSearch,
} from './guards.ts';
export type { RouterContext } from './router-context.ts';
