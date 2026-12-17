import { describe, expect, it } from 'vitest';

import { DEFAULT_LOCALE, isSupportedLocale, SUPPORTED_LOCALES } from './locales.ts';

describe('locales', () => {
  it('supports French and English, French being the default', () => {
    expect(SUPPORTED_LOCALES).toEqual(['fr', 'en']);
    expect(DEFAULT_LOCALE).toBe('fr');
  });

  it('recognises supported locales only', () => {
    expect(isSupportedLocale('en')).toBe(true);
    expect(isSupportedLocale('de')).toBe(false);
  });
});
