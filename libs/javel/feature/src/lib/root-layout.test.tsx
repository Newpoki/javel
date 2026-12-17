import { sessionQueryOptions } from '@javel/auth-data';
import { mockSession } from '@javel/auth-data/mocks';
import authFr from '@javel/auth-feature/i18n/fr.json';
import { createAppRouter, createMemoryHistory, RouterProvider } from '@javel/javel-router';
import { createQueryClient, QueryClientProvider } from '@javel/shared-data';
import { I18nProvider } from '@javel/shared-i18n';
import { createTestI18n } from '@javel/shared-i18n/testing';
import { toast } from '@javel/shared-ui/components/sonner';
import commonFr from '@javel/shared-ui/i18n/fr.json';
import { act, render, screen } from '@testing-library/react';

import fr from '../i18n/fr.json';
import { AuthenticatedLayout } from './authenticated-layout.tsx';
import { PublicLayout } from './public-layout.tsx';
import { RootLayout } from './root-layout.tsx';

describe('RootLayout', () => {
  it('keeps the bar mounted when moving between public and protected pages', async () => {
    const queryClient = createQueryClient();
    queryClient.setQueryData(sessionQueryOptions.queryKey, mockSession);
    const router = createAppRouter(
      { queryClient },
      { history: createMemoryHistory({ initialEntries: ['/settings'] }) },
    );
    router.routesById.__root__.update({ component: RootLayout });
    router.routesById['/_public'].update({ component: PublicLayout });
    router.routesById['/_authenticated'].update({ component: AuthenticatedLayout });
    await router.load();

    render(
      <QueryClientProvider client={queryClient}>
        <I18nProvider i18n={createTestI18n({ javel: fr, auth: authFr, common: commonFr })}>
          <RouterProvider router={router} />
        </I18nProvider>
      </QueryClientProvider>,
    );
    const header = await screen.findByRole('banner');

    await router.navigate({ to: '/sw-coupon' });

    expect(router.state.location.pathname).toBe('/sw-coupon');
    expect(screen.getByRole('banner')).toBe(header);
  });

  it('shows toasts', async () => {
    const queryClient = createQueryClient();
    queryClient.setQueryData(sessionQueryOptions.queryKey, mockSession);
    const router = createAppRouter(
      { queryClient },
      { history: createMemoryHistory({ initialEntries: ['/settings'] }) },
    );
    router.routesById.__root__.update({ component: RootLayout });
    await router.load();
    render(
      <QueryClientProvider client={queryClient}>
        <I18nProvider i18n={createTestI18n({ javel: fr, auth: authFr, common: commonFr })}>
          <RouterProvider router={router} />
        </I18nProvider>
      </QueryClientProvider>,
    );
    await screen.findByRole('banner');

    act(() => {
      toast.success('Saved');
    });

    expect(await screen.findByText('Saved')).toBeInTheDocument();
  });
});
