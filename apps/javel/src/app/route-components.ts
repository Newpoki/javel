import type { Session } from '@javel/auth-data';
import { LoginPageSkeleton } from '@javel/auth-feature/skeletons';
import { DashboardPageSkeleton } from '@javel/dashboard-feature/skeletons';
import {
  GroceryListPageSkeleton,
  GroceryListsPageSkeleton,
  NewGroceryListPageSkeleton,
} from '@javel/groceries-feature/skeletons';
import { HomePageSkeleton } from '@javel/home-feature/skeletons';
import {
  lazyRouteComponent,
  type AppRouter,
  type RouteComponent,
  type RouterIds,
} from '@javel/javel-router';
import { SettingsPageSkeleton } from '@javel/settings-feature/skeletons';
import { useTranslation, type Namespaces } from '@javel/shared-i18n';
import {
  AuthenticatedLayout,
  createRootLayout,
  PageError,
  PublicLayout,
  type NavItem,
} from '@javel/shared-navigation';
import { SwCouponPageSkeleton } from '@javel/sw-coupon-feature/skeletons';

/** Loads the translations of a namespace for the current locale. */
export type LoadNamespace = (namespace: keyof Namespaces) => Promise<unknown>;

type LayoutId = '__root__' | '/_public' | '/_authenticated';
type PageId = Exclude<RouterIds, LayoutId>;

/** A page, the placeholder shown while it loads and, for pages of a resource, what to show when it is missing. */
type PageView = {
  component: RouteComponent;
  pendingComponent: RouteComponent;
  notFoundComponent?: RouteComponent;
};

/** Links of the navigation: the sub-applications, once signed in. */
function useNavItems(session: Session): readonly NavItem[] {
  const { t } = useTranslation('navigation');
  return session === null
    ? []
    : [
        { to: '/groceries', label: t('apps.groceries.name') },
        { to: '/sw-coupon', label: t('apps.swCode.name') },
      ];
}

const layouts = {
  __root__: createRootLayout({ app: 'hub', useItems: useNavItems, showAllApps: false }),
  '/_public': PublicLayout,
  '/_authenticated': AuthenticatedLayout,
} satisfies Record<LayoutId, RouteComponent>;

/**
 * Components of the pages. Layouts are bundled eagerly; pages are loaded on
 * demand, so each feature ships in its own chunk, while their skeletons are
 * bundled eagerly to show at once. A page without a component or a skeleton
 * is a type error.
 *
 * A page's translations load together with its chunk: the router keeps the
 * current page on screen until both are ready, instead of showing a blank page
 * while the new one suspends.
 */
function createPages(loadNamespace: LoadNamespace): Record<PageId, PageView> {
  const withTranslations =
    <T>(namespace: keyof Namespaces, importer: () => Promise<T>) =>
    async (): Promise<T> => {
      const [module] = await Promise.all([importer(), loadNamespace(namespace)]);
      return module;
    };

  const groceriesFeature = withTranslations('groceries', () => import('@javel/groceries-feature'));

  return {
    '/_public/': {
      component: lazyRouteComponent(
        withTranslations('home', () => import('@javel/home-feature')),
        'HomePage',
      ),
      pendingComponent: HomePageSkeleton,
    },
    '/_public/login': {
      component: lazyRouteComponent(
        withTranslations('auth', () => import('@javel/auth-feature')),
        'LoginPage',
      ),
      pendingComponent: LoginPageSkeleton,
    },
    '/_public/settings': {
      component: lazyRouteComponent(
        withTranslations('settings', () => import('@javel/settings-feature')),
        'SettingsPage',
      ),
      pendingComponent: SettingsPageSkeleton,
    },
    '/_authenticated/dashboard': {
      component: lazyRouteComponent(
        withTranslations('dashboard', () => import('@javel/dashboard-feature')),
        'DashboardPage',
      ),
      pendingComponent: DashboardPageSkeleton,
    },
    '/_authenticated/groceries/': {
      component: lazyRouteComponent(groceriesFeature, 'GroceryListsPage'),
      pendingComponent: GroceryListsPageSkeleton,
    },
    '/_authenticated/groceries/new': {
      component: lazyRouteComponent(groceriesFeature, 'NewGroceryListPage'),
      pendingComponent: NewGroceryListPageSkeleton,
    },
    '/_authenticated/groceries/$groceryListId': {
      component: lazyRouteComponent(groceriesFeature, 'GroceryListPage'),
      pendingComponent: GroceryListPageSkeleton,
      notFoundComponent: lazyRouteComponent(groceriesFeature, 'GroceryListNotFound'),
    },
    '/_authenticated/sw-coupon': {
      component: lazyRouteComponent(
        withTranslations('swCoupon', () => import('@javel/sw-coupon-feature')),
        'SwCouponPage',
      ),
      pendingComponent: SwCouponPageSkeleton,
    },
  };
}

function isKeyOf<K extends string>(record: Record<K, unknown>, key: string): key is K {
  return Object.hasOwn(record, key);
}

/** Calls `visit` with each entry of `record`, keys keeping their type. */
function forEachEntry<K extends string, V>(
  record: Record<K, V>,
  visit: (key: K, value: V) => void,
) {
  for (const key of Object.keys(record)) {
    if (isKeyOf(record, key)) {
      visit(key, record[key]);
    }
  }
}

/**
 * Attaches the layouts, pages and page skeletons to the router's routes; a
 * page whose data cannot load shows an error offering to try again.
 */
export function attachRouteComponents(router: AppRouter, loadNamespace: LoadNamespace): void {
  router.update({ ...router.options, defaultErrorComponent: PageError });
  forEachEntry(layouts, (id, component) => {
    router.routesById[id].update({ component });
  });
  forEachEntry(createPages(loadNamespace), (id, view) => {
    router.routesById[id].update(view);
  });
}
