import type { Locale } from './locales.ts';

/**
 * Registry of every translation namespace, keyed by namespace name.
 *
 * Each library augments it with its own namespace so that `t()` keys are
 * type-checked against the library's reference (French) translation file:
 *
 * ```ts
 * import type fr from './fr.json';
 *
 * declare module '@javel/shared-i18n' {
 *   interface Namespaces {
 *     groceries: typeof fr;
 *   }
 * }
 * ```
 */
// oxlint-disable-next-line typescript/consistent-type-definitions, typescript/no-empty-object-type -- must be an interface so libraries can augment it.
export interface Namespaces {}

/** A namespace's translations, keyed by locale and loaded on demand. */
export type TranslationLoaders = Record<Locale, () => Promise<{ default: object }>>;

declare module 'i18next' {
  // oxlint-disable-next-line typescript/consistent-type-definitions -- module augmentation requires an interface.
  interface CustomTypeOptions {
    // Every `useTranslation()` call must name its namespace explicitly.
    defaultNS: false;
    resources: Namespaces;
    strictKeyChecks: true;
  }
}
