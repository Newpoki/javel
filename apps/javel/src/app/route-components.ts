import { AuthenticatedLayout, PublicLayout, RootLayout } from '@javel/javel-feature';
import {
  lazyRouteComponent,
  type AppRouter,
  type RouteComponent,
  type RouterIds,
} from '@javel/javel-router';

/**
 * Component rendered by each route. Layouts are bundled eagerly; pages are
 * loaded on demand, so each feature ships in its own chunk. A route without a
 * component is a type error.
 */
const routeComponents = {
  __root__: RootLayout,
  '/_public': PublicLayout,
  '/_authenticated': AuthenticatedLayout,
  '/_public/': lazyRouteComponent(() => import('@javel/home-feature'), 'HomePage'),
  '/_public/login': lazyRouteComponent(() => import('@javel/auth-feature'), 'LoginPage'),
  '/_public/settings': lazyRouteComponent(() => import('@javel/settings-feature'), 'SettingsPage'),
  '/_authenticated/dashboard': lazyRouteComponent(
    () => import('@javel/dashboard-feature'),
    'DashboardPage',
  ),
  '/_authenticated/groceries': lazyRouteComponent(
    () => import('@javel/groceries-feature'),
    'GroceriesPage',
  ),
  '/_authenticated/sw-coupon': lazyRouteComponent(
    () => import('@javel/sw-coupon-feature'),
    'SwCouponPage',
  ),
} satisfies Record<RouterIds, RouteComponent>;

function isRouterId(id: string): id is RouterIds {
  return Object.hasOwn(routeComponents, id);
}

/** Attaches the page components to the router's routes. */
export function attachRouteComponents(router: AppRouter): void {
  for (const [id, component] of Object.entries(routeComponents)) {
    if (isRouterId(id)) {
      router.routesById[id].update({ component });
    }
  }
}
