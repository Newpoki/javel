import { useLocale } from '@javel/shared-i18n';
import { createRootLayout } from '@javel/shared-navigation';
import { APPLY_THEME_SCRIPT } from '@javel/shared-ui/hooks/use-theme';
import { createRootRouteWithContext, HeadContent, Scripts } from '@tanstack/react-router';
import type { ReactNode } from 'react';

import { portfolioNavigation } from '../navigation.ts';
import type { PortfolioContext } from '../router.tsx';

// oxlint-disable-next-line @nx/enforce-module-boundaries -- the `?url` query hides the shared-ui dependency.
import appCss from '@javel/shared-ui/styles.css?url';

export const Route = createRootRouteWithContext<PortfolioContext>()({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
    ],
    links: [
      { rel: 'stylesheet', href: appCss },
      { rel: 'icon', href: '/favicon.ico' },
    ],
    // Applies the stored theme before the first paint.
    scripts: [{ children: APPLY_THEME_SCRIPT }],
  }),
  shellComponent: Document,
  component: createRootLayout(portfolioNavigation),
});

/** The HTML document, rendered on the server in the language of the URL. */
function Document({ children }: { children: ReactNode }) {
  const { locale } = useLocale();

  return (
    // The theme script changes the class of <html> before React hydrates it.
    <html lang={locale} suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}
