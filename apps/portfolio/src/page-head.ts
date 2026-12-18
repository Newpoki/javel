import {
  DEFAULT_PORTFOLIO_LOCALE,
  isPortfolioLocale,
  pageHead,
  type PageHead,
  type PortfolioLocale,
  type PublicPage,
} from '@javel/portfolio-utils';
import type { I18n, Namespaces } from '@javel/shared-i18n';

import { OWNER, SITE_URL } from './site.ts';

/** Title and description of a page, translated in the language of the request. */
export type PageText = { title: string; description: string };

/** Namespaces of the pages, each defining a `title` and a `description`. */
type PageNamespace = {
  [K in keyof Namespaces]: Namespaces[K] extends PageText ? K : never;
}[keyof Namespaces];

/** Loads a page's translations (loaders run before rendering, on the server too) and returns its text. */
export async function loadPageText(i18n: I18n, namespace: PageNamespace): Promise<PageText> {
  await i18n.loadNamespaces(namespace);
  return {
    title: i18n.t('title', { ns: namespace }),
    description: i18n.t('description', { ns: namespace }),
  };
}

/** Locale of the `{-$locale}` parameter; the `{-$locale}` route already rejected the others. */
export function paramLocale(locale: string | undefined): PortfolioLocale {
  return isPortfolioLocale(locale) ? locale : DEFAULT_PORTFOLIO_LOCALE;
}

/** Tags of a public page: title, description, canonical URL, translations and previews. */
export function publicPageHead(
  page: PublicPage,
  locale: string | undefined,
  text: PageText | undefined,
  image: string = OWNER.image,
): PageHead {
  return pageHead({
    siteUrl: SITE_URL,
    locale: paramLocale(locale),
    page,
    title: text?.title ?? OWNER.name,
    description: text?.description ?? '',
    siteName: OWNER.name,
    image,
  });
}

/** Tags of a page search engines should not list (login, settings, admin). */
export function privatePageHead(title: string | undefined): PageHead {
  return {
    meta: [
      { title: title === undefined ? OWNER.name : `${title} · ${OWNER.name}` },
      { name: 'robots', content: 'noindex' },
    ],
    links: [],
  };
}
