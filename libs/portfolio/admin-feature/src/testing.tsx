import { createPortfolioMocks, type PortfolioMocksOptions } from '@javel/portfolio-data/mocks';
import { createQueryClient, QueryClientProvider } from '@javel/shared-data';
import { renderWithI18n } from '@javel/shared-i18n/testing';
import { RouterProvider } from '@javel/shared-router';
import { createTestRouter } from '@javel/shared-router/testing';
import { Toaster } from '@javel/shared-ui/components/sonner';
import commonFr from '@javel/shared-ui/i18n/fr.json';
import type { RequestHandler } from 'msw';
import { Suspense, type ReactNode } from 'react';

import fr from './i18n/fr.json';

/** Renders a page of the admin panel against a mocked API, and waits for nothing. */
export function renderAdminPage(
  page: ReactNode,
  server: { use: (...handlers: RequestHandler[]) => void },
  options: PortfolioMocksOptions = {},
) {
  const mocks = createPortfolioMocks(options);
  server.use(...mocks.handlers);
  const queryClient = createQueryClient();
  const router = createTestRouter({
    context: { queryClient },
    root: () => (
      <>
        <Suspense>{page}</Suspense>
        <Toaster />
      </>
    ),
    pages: ['/', '/admin', '/admin/projects', '/admin/experiences'],
  });
  renderWithI18n(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
    { resources: { portfolioAdmin: fr, common: commonFr } },
  );
  return { ...mocks, router };
}
