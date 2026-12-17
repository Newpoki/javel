import { AuthenticatedLayout, PublicLayout, RootLayout } from '@javel/javel-feature';
import {
  lazyRouteComponent,
  type AppRouter,
  type RouteComponent,
  type RouterIds,
} from '@javel/javel-router';
import type { Namespaces } from '@javel/shared-i18n';

/** Loads the translations of a namespace for the current locale. */
export type LoadNamespace = (namespace: keyof Namespaces) => Promise<unknown>;

/**
 * Component rendered by each route. Layouts are bundled eagerly; pages are
 * loaded on demand, so each feature ships in its own chunk. A route without a
 * component is a type error.
 *
 * A page's translations load together with its chunk: the router keeps the
 * current page on screen until both are ready, instead of showing a blank page
 * while the new one suspends.
 */
function createRouteComponents(loadNamespace: LoadNamespace) {
  const withTranslations =
    <T>(namespace: keyof Namespaces, importer: () => Promise<T>) =>
    async (): Promise<T> => {
      const [module] = await Promise.all([importer(), loadNamespace(namespace)]);
      return module;
    };

  return {
    __root__: RootLayout,
    '/_public': PublicLayout,
    '/_authenticated': AuthenticatedLayout,
    '/_public/': lazyRouteComponent(
      withTranslations('home', () => import('@javel/home-feature')),
      'HomePage',
    ),
    '/_public/login': lazyRouteComponent(
      withTranslations('auth', () => import('@javel/auth-feature')),
      'LoginPage',
    ),
    '/_public/settings': lazyRouteComponent(
      withTranslations('settings', () => import('@javel/settings-feature')),
      'SettingsPage',
    ),
    '/_authenticated/dashboard': lazyRouteComponent(
      withTranslations('dashboard', () => import('@javel/dashboard-feature')),
      'DashboardPage',
    ),
    '/_authenticated/groceries': lazyRouteComponent(
      withTranslations('groceries', () => import('@javel/groceries-feature')),
      'GroceriesPage',
    ),
    '/_authenticated/sw-coupon': lazyRouteComponent(
      withTranslations('swCoupon', () => import('@javel/sw-coupon-feature')),
      'SwCouponPage',
    ),
  } satisfies Record<RouterIds, RouteComponent>;
}

/** Attaches the page components to the router's routes. */
export function attachRouteComponents(router: AppRouter, loadNamespace: LoadNamespace): void {
  const routeComponents = createRouteComponents(loadNamespace);
  const isRouterId = (id: string): id is RouterIds => Object.hasOwn(routeComponents, id);

  for (const [id, component] of Object.entries(routeComponents)) {
    if (isRouterId(id)) {
      router.routesById[id].update({ component });
    }
  }
}
