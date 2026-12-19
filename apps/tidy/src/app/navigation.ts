import type { Session } from '@javel/auth-data';
import { useTranslation } from '@javel/shared-i18n';
import type { NavigationConfig, NavItem } from '@javel/shared-navigation';

/** The pages of Tidy for signed-in users, and the catalogue for its administrator. */
function useNavItems(session: Session): readonly NavItem[] {
  const { t } = useTranslation('navigation');
  if (session === null) {
    return [];
  }
  const pages: NavItem[] = [
    { to: '/houses', label: t('tidy.houses') },
    { to: '/history', label: t('tidy.history') },
  ];
  return session.user.isAdmin ? [...pages, { to: '/admin', label: t('tidy.admin') }] : pages;
}

export const tidyNavigation: NavigationConfig = { app: 'tidy', useItems: useNavItems };
