import { useTranslation } from 'react-i18next';

import { DEFAULT_LOCALE, isSupportedLocale, SUPPORTED_LOCALES, type Locale } from './locales.ts';

export type UseLocaleResult = {
  /** The locale currently displayed. */
  locale: Locale;
  /** Every locale the user can choose from. */
  locales: readonly Locale[];
  /** Switches the application to another locale and remembers the choice. */
  setLocale: (locale: Locale) => Promise<void>;
};

export function useLocale(): UseLocaleResult {
  // No namespace: without one, i18next would load its default `translation`
  // namespace, which does not exist, and suspend the caller until that fails.
  const { i18n } = useTranslation([]);
  const current = i18n.resolvedLanguage ?? DEFAULT_LOCALE;

  return {
    locale: isSupportedLocale(current) ? current : DEFAULT_LOCALE,
    locales: SUPPORTED_LOCALES,
    setLocale: async (locale) => {
      await i18n.changeLanguage(locale);
    },
  };
}
