import type { TranslationLoaders } from '@javel/shared-i18n';

import type fr from './fr.json';

declare module '@javel/shared-i18n' {
  // oxlint-disable-next-line typescript/consistent-type-definitions -- module augmentation requires an interface.
  interface Namespaces {
    portfolioExperiences: typeof fr;
  }
}

/** Translations of the portfolio experiences page (namespace `portfolioExperiences`). */
export const portfolioExperiencesTranslations: TranslationLoaders = {
  fr: () => import('./fr.json'),
  en: () => import('./en.json'),
};
