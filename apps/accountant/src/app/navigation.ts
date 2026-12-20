import type { Session } from '@javel/auth-data';
import { useTranslation } from '@javel/shared-i18n';
import type { NavigationConfig, NavItem } from '@javel/shared-navigation';

/** The pages of Accountant, for signed-in users. */
function useNavItems(session: Session): readonly NavItem[] {
  const { t } = useTranslation('navigation');
  return session === null
    ? []
    : [
        { to: '/accounts', label: t('accountant.accounts') },
        { to: '/tags', label: t('accountant.tags') },
      ];
}

export const accountantNavigation: NavigationConfig = { app: 'accountant', useItems: useNavItems };
