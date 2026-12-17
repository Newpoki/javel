import { useSession } from '@javel/auth-data';
import type { LinkProps } from '@javel/javel-router';

export type NavItem = {
  to: NonNullable<LinkProps['to']>;
  labelKey: 'nav.login' | 'nav.groceries' | 'nav.swCoupon' | 'nav.settings';
};

const SETTINGS_ITEM: NavItem = { to: '/settings', labelKey: 'nav.settings' };

const SIGNED_OUT_ITEMS: readonly NavItem[] = [
  { to: '/login', labelKey: 'nav.login' },
  SETTINGS_ITEM,
];

const SIGNED_IN_ITEMS: readonly NavItem[] = [
  { to: '/groceries', labelKey: 'nav.groceries' },
  { to: '/sw-coupon', labelKey: 'nav.swCoupon' },
  SETTINGS_ITEM,
];

/** Links of the main navigation, which depend on whether someone is signed in. */
export function useNavItems(): readonly NavItem[] {
  return useSession() === null ? SIGNED_OUT_ITEMS : SIGNED_IN_ITEMS;
}
