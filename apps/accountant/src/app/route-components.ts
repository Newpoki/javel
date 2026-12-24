import {
  AccountPageSkeleton,
  AccountsPageSkeleton,
  CardsPageSkeleton,
  HistoryPageSkeleton,
  RecurrencesPageSkeleton,
  TagsPageSkeleton,
} from '@javel/accountant-feature/skeletons';
import {
  lazyRouteComponent,
  type AppRouter,
  type RouteComponent,
  type RouterIds,
} from '@javel/accountant-router';
import { LoginPageSkeleton } from '@javel/auth-feature/skeletons';
import { SettingsPageSkeleton } from '@javel/settings-feature/skeletons';
import type { Namespaces } from '@javel/shared-i18n';
import {
  AuthenticatedLayout,
  createRootLayout,
  PageError,
  PageNotFound,
  PublicLayout,
} from '@javel/shared-navigation';

import { accountantNavigation } from './navigation.ts';

/** Loads the translations of a namespace for the current locale. */
export type LoadNamespace = (namespace: keyof Namespaces) => Promise<unknown>;

type LayoutId = '__root__' | '/_public' | '/_authenticated';
/** The home page only leads to the accounts. */
type PageId = Exclude<RouterIds, LayoutId | '/_authenticated/'>;

/** A page, the placeholder shown while it loads and, for pages of a resource, what to show when it is missing. */
type PageView = {
  component: RouteComponent;
  pendingComponent: RouteComponent;
  notFoundComponent?: RouteComponent;
};

const layouts = {
  __root__: createRootLayout(accountantNavigation),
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
    <T>(namespace: keyof Namespaces, importer: () => Promise<T>) =>
    async (): Promise<T> => {
      const [module] = await Promise.all([importer(), loadNamespace(namespace)]);
      return module;
    };

  const accountantFeature = withTranslations(
    'accountant',
    () => import('@javel/accountant-feature'),
  );

  return {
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
    '/_authenticated/accounts/': {
      component: lazyRouteComponent(accountantFeature, 'AccountsPage'),
      pendingComponent: AccountsPageSkeleton,
    },
    '/_authenticated/accounts/$accountId': {
      component: lazyRouteComponent(accountantFeature, 'AccountPage'),
      pendingComponent: AccountPageSkeleton,
      notFoundComponent: lazyRouteComponent(accountantFeature, 'AccountNotFound'),
    },
    '/_authenticated/accounts/$accountId_/cards': {
      component: lazyRouteComponent(accountantFeature, 'CardsPage'),
      pendingComponent: CardsPageSkeleton,
      notFoundComponent: lazyRouteComponent(accountantFeature, 'AccountNotFound'),
    },
    '/_authenticated/accounts/$accountId_/history': {
      component: lazyRouteComponent(accountantFeature, 'HistoryPage'),
      pendingComponent: HistoryPageSkeleton,
      notFoundComponent: lazyRouteComponent(accountantFeature, 'AccountNotFound'),
    },
    '/_authenticated/accounts/$accountId_/recurrences': {
      component: lazyRouteComponent(accountantFeature, 'RecurrencesPage'),
      pendingComponent: RecurrencesPageSkeleton,
      notFoundComponent: lazyRouteComponent(accountantFeature, 'AccountNotFound'),
    },
    '/_authenticated/accounts/$accountId_/tags': {
      component: lazyRouteComponent(accountantFeature, 'TagsPage'),
      pendingComponent: TagsPageSkeleton,
      notFoundComponent: lazyRouteComponent(accountantFeature, 'AccountNotFound'),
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
