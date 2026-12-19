import { authTranslations } from '@javel/auth-feature/i18n';
import { settingsTranslations } from '@javel/settings-feature/i18n';
import type { Namespaces, TranslationLoaders } from '@javel/shared-i18n';
import { navigationTranslations } from '@javel/shared-navigation/i18n';
import { commonTranslations } from '@javel/shared-ui/i18n';
import { tidyAdminTranslations } from '@javel/tidy-admin-feature/i18n';
import { tidyTranslations } from '@javel/tidy-feature/i18n';

/** Every translation namespace of the Tidy app; a missing one is a type error. */
export const translations = {
  common: commonTranslations,
  navigation: navigationTranslations,
  auth: authTranslations,
  tidy: tidyTranslations,
  tidyAdmin: tidyAdminTranslations,
  settings: settingsTranslations,
} satisfies Record<keyof Namespaces, TranslationLoaders>;
