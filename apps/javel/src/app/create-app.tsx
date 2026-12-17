import { createAppRouter, RouterProvider, type CreateAppRouterOptions } from '@javel/javel-router';
import { createQueryClient, QueryClientProvider } from '@javel/shared-data';
import { createI18n, I18nProvider } from '@javel/shared-i18n';
import { StrictMode, type ReactElement } from 'react';

import { attachRouteComponents } from './route-components.ts';
import { translations } from './translations.ts';

/** Wires the router, the query client and i18n together and returns the application element. */
export async function createApp(options: CreateAppRouterOptions = {}): Promise<ReactElement> {
  const queryClient = createQueryClient();
  const i18n = await createI18n({ namespaces: translations });
  const router = createAppRouter({ queryClient }, options);
  attachRouteComponents(router);

  return (
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <I18nProvider i18n={i18n}>
          <RouterProvider router={router} />
        </I18nProvider>
      </QueryClientProvider>
    </StrictMode>
  );
}
