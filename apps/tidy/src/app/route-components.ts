import { LoginPageSkeleton } from '@javel/auth-feature/skeletons';
import { SettingsPageSkeleton } from '@javel/settings-feature/skeletons';
import type { Namespaces } from '@javel/shared-i18n';
import {
  AdminError,
  AuthenticatedLayout,
  createRootLayout,
  PageError,
  PageNotFound,
  PublicLayout,
} from '@javel/shared-navigation';
import { AdminListSkeleton } from '@javel/tidy-admin-feature/skeletons';
import {
  HistoryPageSkeleton,
  HousePageSkeleton,
  HousesPageSkeleton,
  RoomPageSkeleton,
  TaskRouteSkeleton,
} from '@javel/tidy-feature/skeletons';
import {
  lazyRouteComponent,
  Outlet,
  type AppRouter,
  type RouteComponent,
  type RouterIds,
} from '@javel/tidy-router';

import { tidyNavigation } from './navigation.ts';

/** Loads the translations of a namespace for the current locale. */
export type LoadNamespace = (namespace: keyof Namespaces) => Promise<unknown>;

type LayoutId = '__root__' | '/_public' | '/_authenticated';
/** Addresses leading to another one, without a page of their own. */
type RedirectId = '/_authenticated/' | '/_authenticated/admin/';
type PageId = Exclude<RouterIds, LayoutId | RedirectId>;

/** A page, the placeholder shown while it loads and what to show when it is missing or fails. */
type PageView = {
  component: RouteComponent;
  pendingComponent: RouteComponent;
  notFoundComponent?: RouteComponent;
  errorComponent?: typeof AdminError;
};

const layouts = {
  __root__: createRootLayout(tidyNavigation),
  '/_public': PublicLayout,
  '/_authenticated': AuthenticatedLayout,
} satisfies Record<LayoutId, RouteComponent>;

/**
 * Components of the pages. Layouts are bundled eagerly; pages are loaded on
 * demand, each feature in its own chunk, while their skeletons are bundled
 * eagerly to show at once. A page without a component or a skeleton is a type
 * error.
 *
 * A page's translations load together with its chunk: the router keeps the
 * current page on screen until both are ready.
 */
function createPages(loadNamespace: LoadNamespace): Record<PageId, PageView> {
  const withTranslations =
    <T>(namespaces: readonly (keyof Namespaces)[], importer: () => Promise<T>) =>
    async (): Promise<T> => {
      const [module] = await Promise.all([importer(), ...namespaces.map(loadNamespace)]);
      return module;
    };

  const tidyFeature = withTranslations(['tidy'], () => import('@javel/tidy-feature'));
  // Its forms share fields with the pages of the rooms.
  const adminFeature = withTranslations(
    ['tidyAdmin', 'tidy'],
    () => import('@javel/tidy-admin-feature'),
  );

  return {
    '/_public/login': {
      component: lazyRouteComponent(
        withTranslations(['auth'], () => import('@javel/auth-feature')),
        'LoginPage',
      ),
      pendingComponent: LoginPageSkeleton,
    },
    '/_public/settings': {
      component: lazyRouteComponent(
        withTranslations(['settings'], () => import('@javel/settings-feature')),
        'SettingsPage',
      ),
      pendingComponent: SettingsPageSkeleton,
    },
    '/_authenticated/houses/': {
      component: lazyRouteComponent(tidyFeature, 'HousesPage'),
      pendingComponent: HousesPageSkeleton,
    },
    '/_authenticated/houses/$houseId/': {
      component: lazyRouteComponent(tidyFeature, 'HousePage'),
      pendingComponent: HousePageSkeleton,
      notFoundComponent: lazyRouteComponent(tidyFeature, 'HouseNotFound'),
    },
    '/_authenticated/houses/$houseId/rooms/$roomId': {
      component: lazyRouteComponent(tidyFeature, 'RoomPage'),
      pendingComponent: RoomPageSkeleton,
      notFoundComponent: lazyRouteComponent(tidyFeature, 'RoomNotFound'),
    },
    '/_authenticated/houses/$houseId/rooms/$roomId/tasks/$taskId': {
      component: lazyRouteComponent(tidyFeature, 'TaskRoute'),
      pendingComponent: TaskRouteSkeleton,
    },
    '/_authenticated/history': {
      component: lazyRouteComponent(tidyFeature, 'HistoryPage'),
      pendingComponent: HistoryPageSkeleton,
    },
    // Loads the catalogue for the pages below.
    '/_authenticated/admin': {
      component: Outlet,
      pendingComponent: AdminListSkeleton,
      errorComponent: AdminError,
    },
    '/_authenticated/admin/rooms': {
      component: lazyRouteComponent(adminFeature, 'AdminRoomsPage'),
      pendingComponent: AdminListSkeleton,
    },
    '/_authenticated/admin/tasks': {
      component: lazyRouteComponent(adminFeature, 'AdminTasksPage'),
      pendingComponent: AdminListSkeleton,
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
 * page that cannot load shows an error offering to try again, an unknown
 * address a page saying so.
 */
export function attachRouteComponents(router: AppRouter, loadNamespace: LoadNamespace): void {
  router.update({
    ...router.options,
    defaultErrorComponent: PageError,
    defaultNotFoundComponent: PageNotFound,
  });
  forEachEntry(layouts, (id, component) => {
    router.routesById[id].update({ component });
  });
  forEachEntry(createPages(loadNamespace), (id, view) => {
    router.routesById[id].update(view);
  });
}
