import {
  createAppRouter,
  createMemoryHistory,
  Outlet,
  RouterProvider,
  type AppRouter,
} from '@javel/accountant-router';
import { sessionQueryOptions } from '@javel/auth-data';
import { mockSession } from '@javel/auth-data/mocks';
import authFr from '@javel/auth-feature/i18n/fr.json';
import { createQueryClient, QueryClientProvider } from '@javel/shared-data';
import { I18nProvider } from '@javel/shared-i18n';
import { createTestI18n } from '@javel/shared-i18n/testing';
import { Toaster } from '@javel/shared-ui/components/sonner';
import commonFr from '@javel/shared-ui/i18n/fr.json';
import { render } from '@testing-library/react';

import fr from './i18n/fr.json';
import { AccountNotFound } from './lib/account-not-found.tsx';
import { AccountPage } from './lib/account-page.tsx';
import { AccountsPage } from './lib/accounts-page.tsx';
import { CardsPage } from './lib/cards-page.tsx';
import { HistoryPage } from './lib/history-page.tsx';
import { RecurrencesPage } from './lib/recurrences-page.tsx';
import { TagsPage } from './lib/tags-page.tsx';
import {
  AccountPageSkeleton,
  AccountsPageSkeleton,
  CardsPageSkeleton,
  HistoryPageSkeleton,
  RecurrencesPageSkeleton,
  TagsPageSkeleton,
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
 * Renders the application router at `path`, signed in, with the pages of Accountant attached the
 * way the application attaches them. API calls go to MSW.
 */
export function renderAccountantAt(path: string): AppRouter {
  const queryClient = createQueryClient();
  queryClient.setQueryData(sessionQueryOptions.queryKey, mockSession);
  const router = createAppRouter(
    { queryClient },
    { history: createMemoryHistory({ initialEntries: [path] }) },
  );
  router.routesById.__root__.update({ component: TestRoot });
  router.routesById['/_authenticated/accounts/'].update({
    component: AccountsPage,
    pendingComponent: AccountsPageSkeleton,
  });
  router.routesById['/_authenticated/accounts/$accountId'].update({
    component: AccountPage,
    pendingComponent: AccountPageSkeleton,
    notFoundComponent: AccountNotFound,
  });
  router.routesById['/_authenticated/accounts/$accountId_/cards'].update({
    component: CardsPage,
    pendingComponent: CardsPageSkeleton,
    notFoundComponent: AccountNotFound,
  });
  router.routesById['/_authenticated/accounts/$accountId_/history'].update({
    component: HistoryPage,
    pendingComponent: HistoryPageSkeleton,
    notFoundComponent: AccountNotFound,
  });
  router.routesById['/_authenticated/accounts/$accountId_/recurrences'].update({
    component: RecurrencesPage,
    pendingComponent: RecurrencesPageSkeleton,
    notFoundComponent: AccountNotFound,
  });
  router.routesById['/_authenticated/accounts/$accountId_/tags'].update({
    component: TagsPage,
    pendingComponent: TagsPageSkeleton,
    notFoundComponent: AccountNotFound,
  });

  render(
    <QueryClientProvider client={queryClient}>
      <I18nProvider i18n={createTestI18n({ accountant: fr, auth: authFr, common: commonFr })}>
        <RouterProvider router={router} />
      </I18nProvider>
    </QueryClientProvider>,
  );
  return router;
}
