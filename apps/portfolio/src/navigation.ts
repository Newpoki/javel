import type { Session } from '@javel/auth-data';
import { isPortfolioLocale, localizePath, localizedPath } from '@javel/portfolio-utils';
import { useLocale, useTranslation } from '@javel/shared-i18n';
import type { NavigationConfig, NavItem } from '@javel/shared-navigation';
import { useCallback } from 'react';

function usePortfolioLocale() {
  const { locale } = useLocale();
  return isPortfolioLocale(locale) ? locale : 'fr';
}

/** Keeps the language of the current page in the links of the navigation. */
function useLocalizePath(): (path: string) => string {
  const locale = usePortfolioLocale();
  return useCallback((path: string) => localizePath(path, locale), [locale]);
}

/** The pages of the portfolio, and the admin panel for its owner. */
function useNavItems(session: Session): readonly NavItem[] {
  const { t } = useTranslation('navigation');
  const locale = usePortfolioLocale();
  const pages: NavItem[] = [
    { to: localizedPath(locale, 'projects'), label: t('portfolio.projects') },
    { to: localizedPath(locale, 'experiences'), label: t('portfolio.experiences') },
    { to: localizedPath(locale, 'about'), label: t('portfolio.about') },
    { to: localizedPath(locale, 'references'), label: t('portfolio.references') },
  ];
  return session?.user.isAdmin === true
    ? [...pages, { to: localizePath('/admin', locale), label: t('portfolio.admin') }]
    : pages;
}

/** The portfolio is public: signing out leads to the home page, not to the login page. */
export const portfolioNavigation: NavigationConfig = {
  app: 'portfolio',
  useItems: useNavItems,
  signOutTo: '/',
  useLocalizePath,
};
