import { sessionQueryOptions } from '@javel/auth-data';
import { mockSession } from '@javel/auth-data/mocks';
import { createQueryClient, QueryClientProvider } from '@javel/shared-data';
import { I18nProvider } from '@javel/shared-i18n';
import { createTestI18n } from '@javel/shared-i18n/testing';
import { Toaster } from '@javel/shared-ui/components/sonner';
import commonFr from '@javel/shared-ui/i18n/fr.json';
import {
  createAppRouter,
  createMemoryHistory,
  Outlet,
  RouterProvider,
  type AppRouter,
} from '@javel/tidy-router';
import type { TidyHouse, TidyRoom, TidyTask } from '@javel/tidy-utils';
import { render } from '@testing-library/react';

import fr from './i18n/fr.json';
import { HistoryPage } from './lib/history-page.tsx';
import { HouseNotFound } from './lib/house-not-found.tsx';
import { HousePage } from './lib/house-page.tsx';
import { HousesPage } from './lib/houses-page.tsx';
import { RoomNotFound } from './lib/room-not-found.tsx';
import { RoomPage, TaskRoute } from './lib/room-page.tsx';
import {
  HistoryPageSkeleton,
  HousePageSkeleton,
  HousesPageSkeleton,
  RoomPageSkeleton,
  TaskRouteSkeleton,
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
 * Renders the application router at `path`, signed in, with the pages of Tidy attached the way
 * the application attaches them. API calls go to MSW.
 */
export function renderTidyAt(path: string): AppRouter {
  const queryClient = createQueryClient();
  queryClient.setQueryData(sessionQueryOptions.queryKey, mockSession);
  const router = createAppRouter(
    { queryClient },
    { history: createMemoryHistory({ initialEntries: [path] }) },
  );
  router.routesById.__root__.update({ component: TestRoot });
  router.routesById['/_authenticated/houses/'].update({
    component: HousesPage,
    pendingComponent: HousesPageSkeleton,
  });
  router.routesById['/_authenticated/houses/$houseId/'].update({
    component: HousePage,
    pendingComponent: HousePageSkeleton,
    notFoundComponent: HouseNotFound,
  });
  router.routesById['/_authenticated/houses/$houseId/rooms/$roomId'].update({
    component: RoomPage,
    pendingComponent: RoomPageSkeleton,
    notFoundComponent: RoomNotFound,
  });
  router.routesById['/_authenticated/houses/$houseId/rooms/$roomId/tasks/$taskId'].update({
    component: TaskRoute,
    pendingComponent: TaskRouteSkeleton,
  });
  router.routesById['/_authenticated/history'].update({
    component: HistoryPage,
    pendingComponent: HistoryPageSkeleton,
  });

  render(
    <QueryClientProvider client={queryClient}>
      <I18nProvider i18n={createTestI18n({ tidy: fr, common: commonFr })}>
        <RouterProvider router={router} />
      </I18nProvider>
    </QueryClientProvider>,
  );
  return router;
}

const DAY = 24 * 60 * 60 * 1000;

export const daysAgo = (days: number): string => new Date(Date.now() - days * DAY).toISOString();

/** A task to do every 10 days, just done unless told otherwise. */
export const testTask = (overrides: Partial<TidyTask> = {}): TidyTask => ({
  id: 'oven',
  presetId: 'clean-oven',
  name: { fr: 'Nettoyer le four', en: 'Clean oven' },
  frequency: { every: 10, unit: 'DAY' },
  lastDoneAt: daysAgo(0),
  ...overrides,
});

export const testHouse = (overrides: Partial<TidyHouse> = {}): TidyHouse => ({
  id: 'home',
  name: 'Appartement',
  imageId: null,
  ...overrides,
});

export const testRoom = (overrides: Partial<TidyRoom> = {}): TidyRoom => ({
  id: 'kitchen-1',
  houseId: 'home',
  roomTypeId: 'kitchen',
  name: { fr: 'Cuisine', en: 'Kitchen' },
  tasks: [],
  ...overrides,
});
