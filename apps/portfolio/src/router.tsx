import { localeOfPath, localizePath, isPortfolioLocale } from '@javel/portfolio-utils';
import { createQueryClient, QueryClientProvider } from '@javel/shared-data';
import {
  createI18n,
  DEFAULT_LOCALE,
  I18nProvider,
  LocaleProvider,
  type ChangeLocale,
  type I18n,
} from '@javel/shared-i18n';
import { PageError, PageNotFound } from '@javel/shared-navigation';
import { writePreference } from '@javel/shared-preferences';
import {
  createAppRouter,
  type CreateAppRouterOptions,
  type RouterContext,
} from '@javel/shared-router';
import { setupRouterSsrQueryIntegration } from '@tanstack/react-router-ssr-query';
import type { ReactNode } from 'react';

import { setApiOrigin } from './api-origin.ts';
import { routeTree } from './route-tree.gen.ts';
import { SHELL_NAMESPACES, translations } from './translations.ts';

setApiOrigin();

/** Dependencies of the portfolio's routes: its i18n instance on top of the usual ones. */
export type PortfolioContext = RouterContext & {
  /** One per request on the server; the `{-$locale}` route sets its language from the URL. */
  i18n: I18n;
};

/**
 * Creates the portfolio router: TanStack Start calls it once per request on
 * the server, and once in the browser.
 */
export async function getRouter(options: CreateAppRouterOptions = {}) {
  const queryClient = createQueryClient();
  // In the browser, start in the language of the page the server rendered.
  const locale =
    typeof window === 'undefined' ? DEFAULT_LOCALE : localeOfPath(window.location.pathname);
  const i18n = await createI18n({ namespaces: translations, locale });
  await i18n.loadNamespaces(SHELL_NAMESPACES);

  const context: PortfolioContext = { queryClient, i18n };
  const router = createAppRouter(routeTree, context, options);

  // The language lives in the URL: switching it opens the same page in the other
  // language, and becomes the preference of the other apps too.
  const changeLocale: ChangeLocale = async (next) => {
    if (isPortfolioLocale(next)) {
      writePreference('locale', next);
      await router.navigate({
        href: localizePath(router.state.location.pathname, next),
        // The same page, which must not slide over itself.
        viewTransition: false,
      });
    }
  };

  function Providers({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>
        <I18nProvider i18n={i18n}>
          <LocaleProvider change={changeLocale}>{children}</LocaleProvider>
        </I18nProvider>
      </QueryClientProvider>
    );
  }

  router.update({
    ...router.options,
    Wrap: Providers,
    defaultErrorComponent: PageError,
    defaultNotFoundComponent: PageNotFound,
  });
  // Hands the browser the data the server rendered the page with.
  setupRouterSsrQueryIntegration({ router, queryClient, wrapQueryClient: false });
  return router;
}
