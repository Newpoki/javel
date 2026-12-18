/** Languages of the portfolio; French is served without a prefix, English under `/en`. */
export const PORTFOLIO_LOCALES = ['fr', 'en'] as const;

export type PortfolioLocale = (typeof PORTFOLIO_LOCALES)[number];

export const DEFAULT_PORTFOLIO_LOCALE: PortfolioLocale = 'fr';

/** The public pages of the portfolio, each available in every locale. */
export const PORTFOLIO_PAGES = ['home', 'projects', 'experiences', 'about', 'references'] as const;

export type PortfolioPage = (typeof PORTFOLIO_PAGES)[number];

/** A public page, or the page of the project with that slug. */
export type PublicPage = PortfolioPage | { project: string };

/** Path of a page, without the locale prefix. */
const PAGE_PATHS: Record<PortfolioPage, string> = {
  home: '/',
  projects: '/projects',
  experiences: '/experiences',
  about: '/about',
  references: '/references',
};

export function isPortfolioLocale(value: unknown): value is PortfolioLocale {
  return PORTFOLIO_LOCALES.some((locale) => locale === value);
}

/** Path of a page in a locale, e.g. `/projects` in French and `/en/projects` in English. */
export function localizedPath(locale: PortfolioLocale, page: PublicPage): string {
  const path =
    typeof page === 'string'
      ? PAGE_PATHS[page]
      : `${PAGE_PATHS.projects}/${encodeURIComponent(page.project)}`;
  if (locale === DEFAULT_PORTFOLIO_LOCALE) {
    return path;
  }
  return path === '/' ? `/${locale}` : `/${locale}${path}`;
}

/** Absolute URL of a page in a locale. */
export function localizedUrl(siteUrl: string, locale: PortfolioLocale, page: PublicPage): string {
  return `${siteUrl.replace(/\/+$/u, '')}${localizedPath(locale, page)}`;
}

/** The locale of a path: English under `/en`, French otherwise. */
export function localeOfPath(pathname: string): PortfolioLocale {
  return /^\/en(?:\/|$)/u.test(pathname) ? 'en' : DEFAULT_PORTFOLIO_LOCALE;
}

/** Path of any page (`/settings`, `/en/projects`…) in a locale. */
export function localizePath(pathname: string, locale: PortfolioLocale): string {
  const path = pathname.replace(/^\/en(?=\/|$)/u, '');
  if (locale === DEFAULT_PORTFOLIO_LOCALE) {
    return path === '' ? '/' : path;
  }
  return path === '' || path === '/' ? `/${locale}` : `/${locale}${path}`;
}
