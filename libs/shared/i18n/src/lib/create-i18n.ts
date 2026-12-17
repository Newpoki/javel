import { readPreference, writePreference } from '@javel/shared-preferences';
import { createInstance, type i18n as I18n } from 'i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import resourcesToBackend from 'i18next-resources-to-backend';
import { initReactI18next } from 'react-i18next';

import { DEFAULT_LOCALE, isSupportedLocale, SUPPORTED_LOCALES, type Locale } from './locales.ts';
import type { TranslationLoaders } from './types.ts';

/** Name of the language detector reading the preference shared by the apps. */
const SHARED_PREFERENCE = 'sharedPreference';

export type CreateI18nOptions = {
  /** Translation loaders of every namespace the application uses, keyed by namespace. */
  namespaces: Record<string, TranslationLoaders>;
  /**
   * The locale to display, when the application decides it, e.g. from the URL.
   * Without it, the locale is the user's preference, shared by every app (see below).
   */
  locale?: Locale;
};

/**
 * Creates the application's i18next instance.
 *
 * Unless `locale` is given, the locale is the user's preference, chosen in any
 * of the apps (`@javel/shared-preferences`), then the browser's, falling back
 * to {@link DEFAULT_LOCALE}; it is stored for every app whenever it changes. Namespaces are loaded lazily, the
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
    const detector = new LanguageDetector();
    detector.addDetector({
      name: SHARED_PREFERENCE,
      lookup: () => readPreference('locale'),
      cacheUserLanguage: (language) => {
        writePreference('locale', language);
      },
    });
    i18n.use(detector);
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
        order: [SHARED_PREFERENCE, 'navigator'],
        caches: [SHARED_PREFERENCE],
      },
    });

  return i18n;
}
