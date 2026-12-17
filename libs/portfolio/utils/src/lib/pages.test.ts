import { isPortfolioLocale, localizedPath, localizedUrl } from './pages.ts';

describe('localizedPath', () => {
  it.each([
    ['fr', 'home', '/'],
    ['fr', 'projects', '/projects'],
    ['en', 'home', '/en'],
    ['en', 'about', '/en/about'],
  ] as const)('gives the %s path of %s', (locale, page, path) => {
    expect(localizedPath(locale, page)).toBe(path);
  });
});

describe('localizedUrl', () => {
  it('ignores a trailing slash of the site URL', () => {
    expect(localizedUrl('https://example.com/', 'en', 'references')).toBe(
      'https://example.com/en/references',
    );
  });
});

describe('isPortfolioLocale', () => {
  it('accepts only the portfolio languages', () => {
    expect(isPortfolioLocale('en')).toBe(true);
    expect(isPortfolioLocale('de')).toBe(false);
    expect(isPortfolioLocale(undefined)).toBe(false);
  });
});
