import { LoginPageSkeleton } from '@javel/auth-feature/skeletons';
import { AppsPageSkeleton } from '@javel/hub-feature/skeletons';
import {
  lazyRouteComponent,
  type AppRouter,
  type RouteComponent,
  type RouterIds,
} from '@javel/hub-router';
import { SettingsPageSkeleton } from '@javel/settings-feature/skeletons';
import type { Namespaces } from '@javel/shared-i18n';
import {
  AuthenticatedLayout,
  createRootLayout,
  PageError,
  PageNotFound,
  PublicLayout,
} from '@javel/shared-navigation';

/** Loads the translations of a namespace for the current locale. */
export type LoadNamespace = (namespace: keyof Namespaces) => Promise<unknown>;

type LayoutId = '__root__' | '/_public' | '/_authenticated';
type PageId = Exclude<RouterIds, LayoutId>;

/** A page and the placeholder shown while it loads. */
type PageView = {
  component: RouteComponent;
  pendingComponent: RouteComponent;
};

const layouts = {
  // The hub lists the applications itself: no links, nor a link back to it.
  __root__: createRootLayout({ app: 'hub', showAllApps: false }),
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
    '/_authenticated/': {
      component: lazyRouteComponent(
        withTranslations('hub', () => import('@javel/hub-feature')),
        'AppsPage',
      ),
      pendingComponent: AppsPageSkeleton,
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
