import {
  createAppRouter,
  RouterProvider,
  type CreateAppRouterOptions,
} from '@javel/accountant-router';
import { createQueryClient, QueryClientProvider } from '@javel/shared-data';
import { createI18n, I18nProvider, type Namespaces } from '@javel/shared-i18n';
import { StrictMode, type ReactElement } from 'react';

import { attachRouteComponents } from './route-components.ts';
import { translations } from './translations.ts';

/** Namespaces of the bar shown on every page (app name, links, user menu). */
const SHELL_NAMESPACES = ['common', 'navigation', 'auth'] satisfies (keyof Namespaces)[];

/** Wires the router, the query client and i18n together and returns the application element. */
export async function createApp(options: CreateAppRouterOptions = {}): Promise<ReactElement> {
  const queryClient = createQueryClient();
  const i18n = await createI18n({ namespaces: translations });
  const router = createAppRouter({ queryClient }, options);
  attachRouteComponents(router, (namespace) => i18n.loadNamespaces(namespace));
  // The bar is on every page: load its translations before the first render.
  await i18n.loadNamespaces(SHELL_NAMESPACES);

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
