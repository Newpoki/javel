/** Locales the application can be displayed in. Add an entry here to support a new language. */
export const SUPPORTED_LOCALES = ['fr', 'en'] as const;

export type Locale = (typeof SUPPORTED_LOCALES)[number];

/** Locale used when the user's preferred language is not supported. */
export const DEFAULT_LOCALE: Locale = 'fr';

export function isSupportedLocale(value: string): value is Locale {
  return (SUPPORTED_LOCALES as readonly string[]).includes(value);
}
