import { sessionQueryOptions } from '@javel/auth-data';
import { mockSession } from '@javel/auth-data/mocks';
import authFr from '@javel/auth-feature/i18n/fr.json';
import {
  createAppRouter,
  createMemoryHistory,
  Outlet,
  RouterProvider,
  type AppRouter,
} from '@javel/groceries-router';
import { createQueryClient, QueryClientProvider, type QueryClient } from '@javel/shared-data';
import { I18nProvider } from '@javel/shared-i18n';
import { createTestI18n } from '@javel/shared-i18n/testing';
import { Toaster } from '@javel/shared-ui/components/sonner';
import commonFr from '@javel/shared-ui/i18n/fr.json';
import { render, within } from '@testing-library/react';

import fr from './i18n/fr.json';
import { GroceryListNotFound } from './lib/grocery-list-not-found.tsx';
import { GroceryListPage } from './lib/grocery-list-page.tsx';
import { GroceryListsPage } from './lib/grocery-lists-page.tsx';
import { NewGroceryListPage } from './lib/new-grocery-list-page.tsx';
import {
  GroceryListPageSkeleton,
  GroceryListsPageSkeleton,
  NewGroceryListPageSkeleton,
} from './skeletons.tsx';

function TestRoot() {
  return (
    <main>
      <Outlet />
      <Toaster />
    </main>
  );
}

/**
 * Renders the application router at `path`, signed in, with the groceries
 * pages attached the way the application attaches them. API calls go to MSW.
 */
export async function renderGroceriesAt(
  path: string,
): Promise<{ router: AppRouter; queryClient: QueryClient }> {
  const queryClient = createQueryClient();
  queryClient.setQueryData(sessionQueryOptions.queryKey, mockSession);
  const router = createAppRouter(
    { queryClient },
    { history: createMemoryHistory({ initialEntries: [path] }) },
  );
  router.routesById.__root__.update({ component: TestRoot });
  router.routesById['/_authenticated/'].update({
    component: GroceryListsPage,
    pendingComponent: GroceryListsPageSkeleton,
  });
  router.routesById['/_authenticated/new'].update({
    component: NewGroceryListPage,
    pendingComponent: NewGroceryListPageSkeleton,
  });
  router.routesById['/_authenticated/$groceryListId'].update({
    component: GroceryListPage,
    pendingComponent: GroceryListPageSkeleton,
    notFoundComponent: GroceryListNotFound,
  });

  render(
    <QueryClientProvider client={queryClient}>
      <I18nProvider i18n={createTestI18n({ auth: authFr, groceries: fr, common: commonFr })}>
        <RouterProvider router={router} />
      </I18nProvider>
    </QueryClientProvider>,
  );
  return { router, queryClient };
}

const visibilityCallbacks = new Set<IntersectionObserverCallback>();

/** Stands in for jsdom's missing IntersectionObserver; see {@link scrollToEnd}. */
export function installIntersectionObserver(): void {
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      readonly #callback: IntersectionObserverCallback;
      constructor(callback: IntersectionObserverCallback) {
        this.#callback = callback;
      }
      observe() {
        visibilityCallbacks.add(this.#callback);
      }
      disconnect() {
        visibilityCallbacks.delete(this.#callback);
      }
    },
  );
}

/** Makes every watched element visible, as when scrolling to the end of a page. */
export function scrollToEnd(): void {
  for (const callback of visibilityCallbacks) {
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- only these fields are read.
    callback([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver);
  }
}

/** Labels of the product rows found in `container`, in order. */
export function productLabels(container: HTMLElement = document.body): (string | null)[] {
  return within(container)
    .getAllByRole('checkbox')
    .map((checkbox) => checkbox.getAttribute('aria-label'));
}
