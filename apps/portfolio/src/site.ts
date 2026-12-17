import { appUrl } from '@javel/shared-navigation';

/** Public URL of the portfolio (`VITE_PORTFOLIO_URL`), used by canonical URLs and the sitemap. */
export const SITE_URL = appUrl('portfolio');

/**
 * The owner of the portfolio, as search engines and job boards see them.
 * `sameAs` lists their profiles elsewhere (LinkedIn, GitHub…).
 */
export const OWNER = {
  name: 'Jason Savelli',
  sameAs: [] as readonly string[],
};
