import {
  DEFAULT_PORTFOLIO_LOCALE,
  localizedUrl,
  PORTFOLIO_LOCALES,
  PORTFOLIO_PAGES,
  type PortfolioLocale,
  type PublicPage,
} from './pages.ts';

/** A `<meta>` tag, in the shape TanStack Router's `head()` expects. */
export type MetaTag =
  | { title: string }
  | { name: string; content: string }
  | { property: string; content: string };

/** A `<link>` tag, in the shape TanStack Router's `head()` expects. */
export type LinkTag = { rel: string; href: string; hrefLang?: string };

export type PageHead = { meta: MetaTag[]; links: LinkTag[] };

export type PageHeadOptions = {
  /** Public URL of the portfolio, e.g. `https://portfolio.example.com`. */
  siteUrl: string;
  locale: PortfolioLocale;
  page: PublicPage;
  /** Title of the page, already translated; the site name is appended. */
  title: string;
  /** Summary shown by search engines and link previews, already translated. */
  description: string;
  /** Name of the site, e.g. the owner's name. */
  siteName: string;
  /** Path of the image of link previews. */
  image: string;
};

/** Open Graph locale of each language. */
const OG_LOCALES: Record<PortfolioLocale, string> = { fr: 'fr_FR', en: 'en_US' };

/**
 * Tags describing a page to search engines and link previews: title,
 * description, canonical URL, the same page in the other languages
 * (`hreflang`), Open Graph and Twitter card.
 */
export function pageHead({
  siteUrl,
  locale,
  page,
  title,
  description,
  siteName,
  image,
}: PageHeadOptions): PageHead {
  const imageUrl = `${siteUrl.replace(/\/+$/u, '')}${image}`;
  const url = localizedUrl(siteUrl, locale, page);
  const fullTitle = page === 'home' ? siteName : `${title} · ${siteName}`;

  return {
    meta: [
      { title: fullTitle },
      { name: 'description', content: description },
      { property: 'og:type', content: page === 'home' ? 'profile' : 'website' },
      { property: 'og:site_name', content: siteName },
      { property: 'og:title', content: fullTitle },
      { property: 'og:description', content: description },
      { property: 'og:url', content: url },
      { property: 'og:image', content: imageUrl },
      { property: 'og:locale', content: OG_LOCALES[locale] },
      ...PORTFOLIO_LOCALES.filter((other) => other !== locale).map((other) => ({
        property: 'og:locale:alternate',
        content: OG_LOCALES[other],
      })),
      { name: 'twitter:card', content: 'summary_large_image' },
      { name: 'twitter:title', content: fullTitle },
      { name: 'twitter:description', content: description },
      { name: 'twitter:image', content: imageUrl },
    ],
    links: [
      { rel: 'canonical', href: url },
      ...PORTFOLIO_LOCALES.map((other) => ({
        rel: 'alternate',
        hrefLang: other,
        href: localizedUrl(siteUrl, other, page),
      })),
      {
        rel: 'alternate',
        hrefLang: 'x-default',
        href: localizedUrl(siteUrl, DEFAULT_PORTFOLIO_LOCALE, page),
      },
    ],
  };
}

export type PersonOptions = {
  siteUrl: string;
  name: string;
  /** Current job title, already translated. */
  jobTitle: string;
  description: string;
  /** Profiles elsewhere (LinkedIn, GitHub…), which tie them to the portfolio. */
  sameAs: readonly string[];
};

/** schema.org `Person` describing the owner, for search engines and job boards. */
export function personJsonLd({
  siteUrl,
  name,
  jobTitle,
  description,
  sameAs,
}: PersonOptions): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name,
    jobTitle,
    description,
    url: siteUrl,
    sameAs: [...sameAs],
  };
}

/** XML sitemap listing every page and project in every language, with its translations. */
export function sitemapXml(siteUrl: string, projectSlugs: readonly string[] = []): string {
  const pages: PublicPage[] = [...PORTFOLIO_PAGES, ...projectSlugs.map((project) => ({ project }))];
  const urls = pages.flatMap((page) =>
    PORTFOLIO_LOCALES.map((locale) => {
      const alternates = PORTFOLIO_LOCALES.map(
        (other) =>
          `    <xhtml:link rel="alternate" hreflang="${other}" href="${localizedUrl(siteUrl, other, page)}"/>`,
      );
      return [
        '  <url>',
        `    <loc>${localizedUrl(siteUrl, locale, page)}</loc>`,
        ...alternates,
        '  </url>',
      ].join('\n');
    }),
  );
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ...urls,
    '</urlset>',
    '',
  ].join('\n');
}

/** robots.txt: everything is public but the admin and login pages. */
export function robotsTxt(siteUrl: string): string {
  return [
    'User-agent: *',
    'Allow: /',
    'Disallow: /admin',
    'Disallow: /login',
    '',
    `Sitemap: ${siteUrl.replace(/\/+$/u, '')}/sitemap.xml`,
    '',
  ].join('\n');
}
