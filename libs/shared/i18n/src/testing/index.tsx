import { render, type RenderOptions, type RenderResult } from '@testing-library/react';
import { createInstance, type i18n as I18n } from 'i18next';
import type { ReactElement } from 'react';
import { I18nextProvider, initReactI18next } from 'react-i18next';

import { DEFAULT_LOCALE, type Locale } from '../lib/locales.ts';

export type TestResources = Record<string, object>;

/** Creates a synchronously initialised i18next instance holding the given namespaces. */
export function createTestI18n(resources: TestResources, locale: Locale = DEFAULT_LOCALE): I18n {
  const i18n = createInstance();
  void i18n.use(initReactI18next).init({
    lng: locale,
    fallbackLng: locale,
    resources: { [locale]: resources },
    defaultNS: false,
    initAsync: false,
    interpolation: { escapeValue: false },
  });
  return i18n;
}

export type RenderWithI18nOptions = Omit<RenderOptions, 'wrapper'> & {
  resources: TestResources;
  locale?: Locale;
};

/** Renders a component inside an i18n provider loaded with the given translations. */
export function renderWithI18n(
  ui: ReactElement,
  { resources, locale, ...options }: RenderWithI18nOptions,
): RenderResult & { i18n: I18n } {
  const i18n = createTestI18n(resources, locale);
  const result = render(<I18nextProvider i18n={i18n}>{ui}</I18nextProvider>, options);
  return { ...result, i18n };
}

type Translations = { readonly [key: string]: unknown };

function isTranslations(value: unknown): value is Translations {
  return typeof value === 'object' && value !== null;
}

/**
 * Lists the keys present in one translation file but missing from the other,
 * so every locale can be checked against the reference one in unit tests.
 */
export function diffTranslationKeys(reference: Translations, other: Translations): string[] {
  const referenceKeys = new Set(flattenKeys(reference));
  const otherKeys = new Set(flattenKeys(other));
  return [
    ...[...referenceKeys].filter((key) => !otherKeys.has(key)).map((key) => `missing: ${key}`),
    ...[...otherKeys].filter((key) => !referenceKeys.has(key)).map((key) => `extra: ${key}`),
  ];
}

function flattenKeys(value: Translations, prefix = ''): string[] {
  return Object.entries(value).flatMap(([key, child]) => {
    const path = prefix === '' ? key : `${prefix}.${key}`;
    return isTranslations(child) ? flattenKeys(child, path) : [path];
  });
}
