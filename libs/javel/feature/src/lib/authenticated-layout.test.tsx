import { sessionQueryOptions } from '@javel/auth-data';
import { mockSession } from '@javel/auth-data/mocks';
import { createAppRouter, createMemoryHistory, RouterProvider } from '@javel/javel-router';
import { createQueryClient, QueryClientProvider } from '@javel/shared-data';
import { I18nProvider } from '@javel/shared-i18n';
import { createTestI18n } from '@javel/shared-i18n/testing';
import { render, screen } from '@testing-library/react';

import fr from '../i18n/fr.json';
import { AuthenticatedLayout } from './authenticated-layout.tsx';
import { RootLayout } from './root-layout.tsx';

async function renderAt(path: string) {
  const queryClient = createQueryClient();
  queryClient.setQueryData(sessionQueryOptions.queryKey, mockSession);
  const router = createAppRouter(
    { queryClient },
    { history: createMemoryHistory({ initialEntries: [path] }) },
  );
  router.routesById.__root__.update({ component: RootLayout });
  router.routesById['/_authenticated'].update({ component: AuthenticatedLayout });
  router.routesById['/_authenticated/groceries'].update({ component: () => null });
  await router.load();

  render(
    <QueryClientProvider client={queryClient}>
      <I18nProvider i18n={createTestI18n({ javel: fr })}>
        <RouterProvider router={router} />
      </I18nProvider>
    </QueryClientProvider>,
  );
}

describe('AuthenticatedLayout', () => {
  it('links to every authenticated page and highlights the current one', async () => {
    await renderAt('/groceries');

    const nav = await screen.findByRole('navigation', { name: fr.nav.label });
    expect(nav).toBeInTheDocument();
    expect(screen.getByRole('link', { name: fr.nav.dashboard })).toHaveAttribute(
      'href',
      '/dashboard',
    );
    expect(screen.getByRole('link', { name: fr.nav.swCoupon })).toHaveAttribute(
      'href',
      '/sw-coupon',
    );
    expect(screen.getByRole('link', { name: fr.nav.groceries })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });
});
