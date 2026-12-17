import { createContext, createElement, useContext, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { DEFAULT_LOCALE, isSupportedLocale, SUPPORTED_LOCALES, type Locale } from './locales.ts';

/** Switches the displayed locale, wherever the application keeps it (preference, URL…). */
export type ChangeLocale = (locale: Locale) => Promise<void>;

const LocaleChange = createContext<ChangeLocale | undefined>(undefined);

export type LocaleProviderProps = {
  /** How to switch locales, e.g. by navigating to the same page in the other locale. */
  change: ChangeLocale;
  children: ReactNode;
};

/**
 * Lets the application decide how locales are switched. Without it, switching
 * changes the locale in place and stores the user's choice.
 */
export function LocaleProvider({ change, children }: LocaleProviderProps) {
  return createElement(LocaleChange.Provider, { value: change }, children);
}

export type UseLocaleResult = {
  /** The locale currently displayed. */
  locale: Locale;
  /** Every locale the user can choose from. */
  locales: readonly Locale[];
  /** Switches the application to another locale. */
  setLocale: ChangeLocale;
};

export function useLocale(): UseLocaleResult {
  // No namespace: without one, i18next would load its default `translation`
  // namespace, which does not exist, and suspend the caller until that fails.
  const { i18n } = useTranslation([]);
  const change = useContext(LocaleChange);
  // Before any namespace is loaded there is no resolved language yet.
  const current = i18n.resolvedLanguage ?? i18n.language;

  return {
    locale: isSupportedLocale(current) ? current : DEFAULT_LOCALE,
    locales: SUPPORTED_LOCALES,
    setLocale:
      change ??
      (async (locale) => {
        await i18n.changeLanguage(locale);
      }),
  };
}
