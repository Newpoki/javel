import { appUrl } from '@javel/shared-navigation';

/** Public URL of the portfolio (`WEB_ORIGIN_PORTFOLIO`), used by canonical URLs and the sitemap. */
export const SITE_URL = appUrl('portfolio');

/**
 * The owner of the portfolio, as search engines and job boards see them.
 * `sameAs` lists their profiles elsewhere (LinkedIn, GitHub…).
 */
export const OWNER = {
  name: 'Jason Savelli',
  /** Photo shown by the previews of links, unless the page has its own image. */
  image: '/about/me-preview.jpg',
  sameAs: ['https://github.com/Newpoki'] as readonly string[],
};
