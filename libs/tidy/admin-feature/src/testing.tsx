import { sessionQueryOptions } from '@javel/auth-data';
import { mockAdminSession } from '@javel/auth-data/mocks';
import { createQueryClient, QueryClientProvider } from '@javel/shared-data';
import { renderWithI18n } from '@javel/shared-i18n/testing';
import commonFr from '@javel/shared-ui/i18n/fr.json';
import tidyFr from '@javel/tidy-feature/i18n/fr.json';
import { createAppRouter, createMemoryHistory, RouterProvider } from '@javel/tidy-router';

import fr from './i18n/fr.json';
import { AdminRoomsPage } from './lib/admin-rooms-page.tsx';
import { AdminTasksPage } from './lib/admin-tasks-page.tsx';
import { AdminListSkeleton } from './skeletons.tsx';

/** Renders a page of the admin panel, signed in as an administrator. API calls go to MSW. */
export function renderAdminAt(path: '/admin' | '/admin/rooms' | '/admin/tasks'): void {
  const queryClient = createQueryClient();
  queryClient.setQueryData(sessionQueryOptions.queryKey, mockAdminSession);
  const router = createAppRouter(
    { queryClient },
    { history: createMemoryHistory({ initialEntries: [path] }) },
  );
  router.routesById['/_authenticated/admin'].update({ pendingComponent: AdminListSkeleton });
  router.routesById['/_authenticated/admin/rooms'].update({ component: AdminRoomsPage });
  router.routesById['/_authenticated/admin/tasks'].update({ component: AdminTasksPage });
  renderWithI18n(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
    { resources: { tidyAdmin: fr, tidy: tidyFr, common: commonFr } },
  );
}
