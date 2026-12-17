import { sessionQueryOptions } from '@javel/auth-data';
import { mockSession } from '@javel/auth-data/mocks';
import authFr from '@javel/auth-feature/i18n/fr.json';
import { createQueryClient, QueryClientProvider } from '@javel/shared-data';
import { I18nProvider } from '@javel/shared-i18n';
import { createTestI18n } from '@javel/shared-i18n/testing';
import { RouterProvider } from '@javel/shared-router';
import { createTestRouter } from '@javel/shared-router/testing';
import { toast } from '@javel/shared-ui/components/sonner';
import commonFr from '@javel/shared-ui/i18n/fr.json';
import { act, render, screen } from '@testing-library/react';

import fr from '../i18n/fr.json';
import { createRootLayout } from './root-layout.tsx';

async function renderLayout() {
  const queryClient = createQueryClient();
  queryClient.setQueryData(sessionQueryOptions.queryKey, mockSession);
  const router = createTestRouter({
    context: { queryClient },
    root: createRootLayout({ app: 'hub' }),
    path: '/settings',
  });
  await router.load();
  render(
    <QueryClientProvider client={queryClient}>
      <I18nProvider i18n={createTestI18n({ navigation: fr, auth: authFr, common: commonFr })}>
        <RouterProvider router={router} />
      </I18nProvider>
    </QueryClientProvider>,
  );
  return router;
}

describe('createRootLayout', () => {
  it('keeps the bar mounted when moving between pages', async () => {
    const router = await renderLayout();
    const header = await screen.findByRole('banner');

    await act(() => router.navigate({ to: '/' }));

    expect(router.state.location.pathname).toBe('/');
    expect(screen.getByRole('banner')).toBe(header);
  });

  it('shows toasts', async () => {
    await renderLayout();
    await screen.findByRole('banner');

    act(() => {
      toast.success('Saved');
    });

    expect(await screen.findByText('Saved')).toBeInTheDocument();
  });
});
