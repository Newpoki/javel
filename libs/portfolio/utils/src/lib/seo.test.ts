import { pageHead, personJsonLd, robotsTxt, sitemapXml } from './seo.ts';

const siteUrl = 'https://portfolio.example.com';

describe('pageHead', () => {
  const head = pageHead({
    siteUrl,
    locale: 'en',
    page: 'projects',
    title: 'Projects',
    description: 'What I built.',
    siteName: 'Ada Lovelace',
    image: '/me.jpg',
  });

  it('titles and describes the page', () => {
    expect(head.meta).toContainEqual({ title: 'Projects · Ada Lovelace' });
    expect(head.meta).toContainEqual({ name: 'description', content: 'What I built.' });
    expect(head.meta).toContainEqual({ property: 'og:title', content: 'Projects · Ada Lovelace' });
    expect(head.meta).toContainEqual({ property: 'og:locale', content: 'en_US' });
    expect(head.meta).toContainEqual({ property: 'og:locale:alternate', content: 'fr_FR' });
  });

  it('previews links with an image, which needs an absolute address', () => {
    expect(head.meta).toContainEqual({ property: 'og:image', content: `${siteUrl}/me.jpg` });
    expect(head.meta).toContainEqual({ name: 'twitter:image', content: `${siteUrl}/me.jpg` });
  });

  it('points to its canonical URL and its translations', () => {
    expect(head.links).toEqual([
      { rel: 'canonical', href: `${siteUrl}/en/projects` },
      { rel: 'alternate', hrefLang: 'fr', href: `${siteUrl}/projects` },
      { rel: 'alternate', hrefLang: 'en', href: `${siteUrl}/en/projects` },
      { rel: 'alternate', hrefLang: 'x-default', href: `${siteUrl}/projects` },
    ]);
  });

  it('titles the home page with the site name alone', () => {
    const home = pageHead({
      siteUrl,
      locale: 'fr',
      page: 'home',
      title: 'Accueil',
      description: 'Portfolio.',
      siteName: 'Ada Lovelace',
      image: '/me.jpg',
    });

    expect(home.meta).toContainEqual({ title: 'Ada Lovelace' });
    expect(home.meta).toContainEqual({ property: 'og:type', content: 'profile' });
  });
});

describe('personJsonLd', () => {
  it('describes the owner as a schema.org Person', () => {
    expect(
      personJsonLd({
        siteUrl,
        name: 'Ada Lovelace',
        jobTitle: 'Engineer',
        description: 'Analytical engines.',
        sameAs: ['https://github.com/ada'],
      }),
    ).toEqual({
      '@context': 'https://schema.org',
      '@type': 'Person',
      name: 'Ada Lovelace',
      jobTitle: 'Engineer',
      description: 'Analytical engines.',
      url: siteUrl,
      sameAs: ['https://github.com/ada'],
    });
  });
});

describe('sitemapXml', () => {
  it('lists every page in every language with its translations', () => {
    const xml = sitemapXml(siteUrl);

    expect(xml.match(/<url>/gu)).toHaveLength(10);
    expect(xml).toContain(`<loc>${siteUrl}/en/about</loc>`);
    expect(xml).toContain(`<xhtml:link rel="alternate" hreflang="fr" href="${siteUrl}/about"/>`);
  });

  it('lists the projects too', () => {
    const xml = sitemapXml(siteUrl, ['engine']);

    expect(xml.match(/<url>/gu)).toHaveLength(12);
    expect(xml).toContain(`<loc>${siteUrl}/en/projects/engine</loc>`);
  });
});

describe('robotsTxt', () => {
  it('hides the private pages and points to the sitemap', () => {
    const robots = robotsTxt(`${siteUrl}/`);

    expect(robots).toContain('Disallow: /admin');
    expect(robots).toContain('Disallow: /login');
    expect(robots).toContain(`Sitemap: ${siteUrl}/sitemap.xml`);
  });
});
