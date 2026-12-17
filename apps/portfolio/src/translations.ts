import { authTranslations } from '@javel/auth-feature/i18n';
import { portfolioAboutTranslations } from '@javel/portfolio-about-feature/i18n';
import { portfolioAdminTranslations } from '@javel/portfolio-admin-feature/i18n';
import { portfolioExperiencesTranslations } from '@javel/portfolio-experiences-feature/i18n';
import { portfolioHomeTranslations } from '@javel/portfolio-home-feature/i18n';
import { portfolioProjectsTranslations } from '@javel/portfolio-projects-feature/i18n';
import { portfolioReferencesTranslations } from '@javel/portfolio-references-feature/i18n';
import { settingsTranslations } from '@javel/settings-feature/i18n';
import type { Namespaces, TranslationLoaders } from '@javel/shared-i18n';
import { navigationTranslations } from '@javel/shared-navigation/i18n';
import { commonTranslations } from '@javel/shared-ui/i18n';

/** Every translation namespace of the portfolio; a missing one is a type error. */
export const translations = {
  common: commonTranslations,
  navigation: navigationTranslations,
  auth: authTranslations,
  settings: settingsTranslations,
  portfolioHome: portfolioHomeTranslations,
  portfolioProjects: portfolioProjectsTranslations,
  portfolioExperiences: portfolioExperiencesTranslations,
  portfolioAbout: portfolioAboutTranslations,
  portfolioReferences: portfolioReferencesTranslations,
  portfolioAdmin: portfolioAdminTranslations,
} satisfies Record<keyof Namespaces, TranslationLoaders>;

/** Namespaces of the bar shown on every page, loaded before the first render. */
export const SHELL_NAMESPACES = ['common', 'navigation', 'auth'] satisfies (keyof Namespaces)[];
