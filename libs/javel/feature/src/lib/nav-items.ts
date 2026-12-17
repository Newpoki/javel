import type { Session } from '@javel/auth-data';
import type { LinkProps } from '@javel/javel-router';

export type NavItem = {
  to: NonNullable<LinkProps['to']>;
  labelKey: 'nav.login' | 'nav.groceries' | 'nav.swCoupon';
};

const SIGNED_OUT_ITEMS: readonly NavItem[] = [{ to: '/login', labelKey: 'nav.login' }];

const SIGNED_IN_ITEMS: readonly NavItem[] = [
  { to: '/groceries', labelKey: 'nav.groceries' },
  { to: '/sw-coupon', labelKey: 'nav.swCoupon' },
];

/** Links of the main navigation, which depend on whether someone is signed in. */
export function navItemsFor(session: Session): readonly NavItem[] {
  return session === null ? SIGNED_OUT_ITEMS : SIGNED_IN_ITEMS;
}
