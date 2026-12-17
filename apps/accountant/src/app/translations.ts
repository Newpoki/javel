import { accountantTranslations } from '@javel/accountant-feature/i18n';
import { authTranslations } from '@javel/auth-feature/i18n';
import { settingsTranslations } from '@javel/settings-feature/i18n';
import type { Namespaces, TranslationLoaders } from '@javel/shared-i18n';
import { navigationTranslations } from '@javel/shared-navigation/i18n';
import { commonTranslations } from '@javel/shared-ui/i18n';

/** Every translation namespace of the Accountant app; a missing one is a type error. */
export const translations = {
  common: commonTranslations,
  navigation: navigationTranslations,
  auth: authTranslations,
  accountant: accountantTranslations,
  settings: settingsTranslations,
} satisfies Record<keyof Namespaces, TranslationLoaders>;
