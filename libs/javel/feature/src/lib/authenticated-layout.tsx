import { SignOutButton } from '@javel/auth-feature';
import { Link, Outlet, type LinkProps } from '@javel/javel-router';
import { useTranslation } from '@javel/shared-i18n';
import { Button } from '@javel/shared-ui/components/button';

import { AppHeader } from './app-header.tsx';

type NavItem = {
  to: NonNullable<LinkProps['to']>;
  labelKey: 'nav.dashboard' | 'nav.groceries' | 'nav.swCoupon';
};

const NAV_ITEMS: readonly NavItem[] = [
  { to: '/dashboard', labelKey: 'nav.dashboard' },
  { to: '/groceries', labelKey: 'nav.groceries' },
  { to: '/sw-coupon', labelKey: 'nav.swCoupon' },
];

/** Layout of the pages that require a signed-in user. */
export function AuthenticatedLayout() {
  const { t } = useTranslation('javel');

  return (
    <>
      <AppHeader>
        <nav aria-label={t('nav.label')} className="flex items-center gap-1">
          {NAV_ITEMS.map((item) => (
            <Button key={item.to} variant="ghost" size="sm" asChild>
              <Link to={item.to} activeProps={{ 'aria-current': 'page', className: 'bg-muted' }}>
                {t(item.labelKey)}
              </Link>
            </Button>
          ))}
        </nav>
        <div className="ml-auto">
          <SignOutButton />
        </div>
      </AppHeader>
      <main className="mx-auto max-w-5xl p-6">
        <Outlet />
      </main>
    </>
  );
}
