import { clearPreferences } from '../testing.ts';
import { readCookie, readPreference, sharedCookieDomain, writePreference } from './preferences.ts';

afterEach(() => {
  clearPreferences();
});

describe('sharedCookieDomain', () => {
  it('shares the cookies on the hub domain, from the hub and its subdomains', () => {
    expect(sharedCookieDomain('https://example.com', 'example.com')).toBe('example.com');
    expect(sharedCookieDomain('https://example.com/', 'groceries.example.com')).toBe('example.com');
  });

  it('sets no domain elsewhere, nor on localhost where ports share cookies', () => {
    expect(sharedCookieDomain('https://example.com', 'other.org')).toBeUndefined();
    expect(sharedCookieDomain('http://localhost:4200', 'localhost')).toBeUndefined();
    expect(sharedCookieDomain('http://127.0.0.1:4200', '127.0.0.1')).toBeUndefined();
    expect(sharedCookieDomain(undefined, 'example.com')).toBeUndefined();
  });
});

describe('readCookie', () => {
  it('reads a cookie of a Cookie header', () => {
    expect(readCookie('a=1; javel.theme=dark; b=2', 'javel.theme')).toBe('dark');
    expect(readCookie('a=1', 'javel.theme')).toBeUndefined();
  });
});

describe('preferences', () => {
  it('stores a preference in a cookie every app reads', () => {
    writePreference('theme', 'dark');

    expect(readCookie(document.cookie, 'javel.theme')).toBe('dark');
    expect(readPreference('theme')).toBe('dark');
  });

  it('has nothing to return when nothing was chosen', () => {
    expect(readPreference('locale')).toBeUndefined();
  });

  it('moves a preference kept by an app in its own storage to the shared cookie', () => {
    localStorage.setItem('javel.locale', 'en');

    expect(readPreference('locale')).toBe('en');
    expect(readCookie(document.cookie, 'javel.locale')).toBe('en');
    expect(localStorage.getItem('javel.locale')).toBeNull();
  });
});
