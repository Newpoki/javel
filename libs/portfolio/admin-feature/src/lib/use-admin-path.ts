import { localizePath } from '@javel/portfolio-utils';
import { useLocale } from '@javel/shared-i18n';

/** Keeps the language of the page in the addresses of the admin panel. */
export function useAdminPath(): (path: `/admin${string}`) => string {
  const { locale } = useLocale();
  return (path) => localizePath(path, locale);
}
