import {
  isPortfolioLocale,
  localeOfPath,
  localizedPath,
  localizedUrl,
  localizePath,
} from './pages.ts';

describe('localizedPath', () => {
  it.each([
    ['fr', 'home', '/'],
    ['fr', 'projects', '/projects'],
    ['en', 'home', '/en'],
    ['en', 'about', '/en/about'],
    ['en', { project: 'engine' }, '/en/projects/engine'],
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

describe('localeOfPath', () => {
  it.each([
    ['/', 'fr'],
    ['/projects', 'fr'],
    ['/english', 'fr'],
    ['/en', 'en'],
    ['/en/about', 'en'],
  ] as const)('reads the locale of %s', (path, locale) => {
    expect(localeOfPath(path)).toBe(locale);
  });
});

describe('localizePath', () => {
  it.each([
    ['/', 'en', '/en'],
    ['/settings', 'en', '/en/settings'],
    ['/en/settings', 'en', '/en/settings'],
    ['/en', 'fr', '/'],
    ['/en/projects', 'fr', '/projects'],
    ['/english', 'fr', '/english'],
  ] as const)('gives %s in %s', (path, locale, localized) => {
    expect(localizePath(path, locale)).toBe(localized);
  });
});
