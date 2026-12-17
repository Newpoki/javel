import { authTranslations } from '@javel/auth-feature/i18n';
import { dashboardTranslations } from '@javel/dashboard-feature/i18n';
import { groceriesTranslations } from '@javel/groceries-feature/i18n';
import { homeTranslations } from '@javel/home-feature/i18n';
import { settingsTranslations } from '@javel/settings-feature/i18n';
import type { Namespaces, TranslationLoaders } from '@javel/shared-i18n';
import { navigationTranslations } from '@javel/shared-navigation/i18n';
import { commonTranslations } from '@javel/shared-ui/i18n';
import { swCouponTranslations } from '@javel/sw-coupon-feature/i18n';

/** Every translation namespace of the application; a missing one is a type error. */
export const translations = {
  common: commonTranslations,
  navigation: navigationTranslations,
  auth: authTranslations,
  home: homeTranslations,
  dashboard: dashboardTranslations,
  groceries: groceriesTranslations,
  swCoupon: swCouponTranslations,
  settings: settingsTranslations,
} satisfies Record<keyof Namespaces, TranslationLoaders>;
