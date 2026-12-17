import { createInstance, type i18n as I18n } from 'i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import resourcesToBackend from 'i18next-resources-to-backend';
import { initReactI18next } from 'react-i18next';

import { DEFAULT_LOCALE, isSupportedLocale, SUPPORTED_LOCALES } from './locales.ts';
import type { TranslationLoaders } from './types.ts';

export const LOCALE_STORAGE_KEY = 'javel.locale';

export type CreateI18nOptions = {
  /** Translation loaders of every namespace the application uses, keyed by namespace. */
  namespaces: Record<string, TranslationLoaders>;
};

/**
 * Creates the application's i18next instance.
 *
 * The locale is detected from local storage, then from the browser, and falls
 * back to {@link DEFAULT_LOCALE}. Namespaces are loaded lazily, the first time a
 * component asks for them.
 */
export async function createI18n({ namespaces }: CreateI18nOptions): Promise<I18n> {
  const i18n = createInstance();

  i18n.on('languageChanged', (locale) => {
    document.documentElement.lang = locale;
  });

  await i18n
    .use(LanguageDetector)
    .use(
      resourcesToBackend(async (locale: string, namespace: string) => {
        const loaders = namespaces[namespace];
        if (loaders === undefined || !isSupportedLocale(locale)) {
          throw new Error(`No "${locale}" translations registered for namespace "${namespace}".`);
        }
        return (await loaders[locale]()).default;
      }),
    )
    .use(initReactI18next)
    .init({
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
