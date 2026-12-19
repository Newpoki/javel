import { useLocale } from '@javel/shared-i18n';
import type { LocalizedName } from '@javel/tidy-utils';

/** Picks the name of something in the language of the application. */
export function useLocalizedName(): (name: LocalizedName) => string {
  const { locale } = useLocale();
  return (name) => name[locale];
}
