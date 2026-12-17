import { isPortfolioLocale } from '@javel/portfolio-utils';
import { createFileRoute, notFound, redirect } from '@tanstack/react-router';

/**
 * Optional language prefix of every page: none for French, `/en` for English.
 * Sets the language of the request's translations before the pages load.
 */
export const Route = createFileRoute('/{-$locale}')({
  beforeLoad: async ({ params, context, location }) => {
    if (params.locale === 'fr') {
      // French pages have no prefix: one URL per page and language.
      throw redirect({
        href: location.href.replace(/^\/fr(?=[/?#]|$)/u, '') || '/',
        statusCode: 301,
      });
    }
    if (params.locale !== undefined && !isPortfolioLocale(params.locale)) {
      throw notFound();
    }
    await context.i18n.changeLanguage(params.locale ?? 'fr');
  },
});
