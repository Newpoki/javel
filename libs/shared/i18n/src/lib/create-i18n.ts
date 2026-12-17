import { createInstance, type i18n as I18n } from 'i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import resourcesToBackend from 'i18next-resources-to-backend';
import { initReactI18next } from 'react-i18next';

import { DEFAULT_LOCALE, isSupportedLocale, SUPPORTED_LOCALES, type Locale } from './locales.ts';
import type { TranslationLoaders } from './types.ts';

export const LOCALE_STORAGE_KEY = 'javel.locale';

export type CreateI18nOptions = {
  /** Translation loaders of every namespace the application uses, keyed by namespace. */
  namespaces: Record<string, TranslationLoaders>;
  /**
   * The locale to display, when the application decides it, e.g. from the URL.
   * Without it, the locale is the user's stored preference (see below).
   */
  locale?: Locale;
};

/**
 * Creates the application's i18next instance.
 *
 * Unless `locale` is given, the locale is the user's preference: read from
 * local storage, then from the browser, falling back to {@link DEFAULT_LOCALE},
 * and stored again whenever it changes. Namespaces are loaded lazily, the
 * first time a component asks for them. Works on the server too.
 */
export async function createI18n({ namespaces, locale }: CreateI18nOptions): Promise<I18n> {
  const i18n = createInstance();

  if (typeof document !== 'undefined') {
    i18n.on('languageChanged', (current) => {
      document.documentElement.lang = current;
    });
  }
  if (locale === undefined) {
    i18n.use(LanguageDetector);
  }

  await i18n
    .use(
      resourcesToBackend(async (language: string, namespace: string) => {
        const loaders = namespaces[namespace];
        if (loaders === undefined || !isSupportedLocale(language)) {
          throw new Error(`No "${language}" translations registered for namespace "${namespace}".`);
        }
        return (await loaders[language]()).default;
      }),
    )
    .use(initReactI18next)
    .init({
      ...(locale === undefined ? {} : { lng: locale }),
      supportedLngs: SUPPORTED_LOCALES,
      fallbackLng: DEFAULT_LOCALE,
      nonExplicitSupportedLngs: true,
      load: 'languageOnly',
      ns: [],
      defaultNS: false,
      interpolation: {
        // React already escapes rendered values.
        escapeValue: false,
      },
      detection: {
        order: ['localStorage', 'navigator'],
        lookupLocalStorage: LOCALE_STORAGE_KEY,
        caches: ['localStorage'],
      },
    });

  return i18n;
}
