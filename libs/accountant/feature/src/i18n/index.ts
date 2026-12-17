import type { TranslationLoaders } from '@javel/shared-i18n';

import type fr from './fr.json';

declare module '@javel/shared-i18n' {
  // oxlint-disable-next-line typescript/consistent-type-definitions -- module augmentation requires an interface.
  interface Namespaces {
    accountant: typeof fr;
  }
}

/** Translations of the accountant feature (namespace `accountant`). */
export const accountantTranslations: TranslationLoaders = {
  fr: () => import('./fr.json'),
  en: () => import('./en.json'),
};
