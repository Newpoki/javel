export { I18nextProvider as I18nProvider, Trans, useTranslation } from 'react-i18next';

export { createI18n, LOCALE_STORAGE_KEY, type CreateI18nOptions } from './lib/create-i18n.ts';
export {
  DEFAULT_LOCALE,
  isSupportedLocale,
  SUPPORTED_LOCALES,
  type Locale,
} from './lib/locales.ts';
export type { Namespaces, TranslationLoaders } from './lib/types.ts';
export type { i18n as I18n } from 'i18next';
export {
  LocaleProvider,
  useLocale,
  type ChangeLocale,
  type LocaleProviderProps,
  type UseLocaleResult,
} from './lib/use-locale.ts';
