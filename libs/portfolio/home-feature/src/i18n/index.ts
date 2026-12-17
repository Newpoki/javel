import type { TranslationLoaders } from '@javel/shared-i18n';

import type fr from './fr.json';

declare module '@javel/shared-i18n' {
  // oxlint-disable-next-line typescript/consistent-type-definitions -- module augmentation requires an interface.
  interface Namespaces {
    portfolioHome: typeof fr;
  }
}

/** Translations of the portfolio home page (namespace `portfolioHome`). */
export const portfolioHomeTranslations: TranslationLoaders = {
  fr: () => import('./fr.json'),
  en: () => import('./en.json'),
};
