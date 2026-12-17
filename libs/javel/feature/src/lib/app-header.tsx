import { useSessionState } from '@javel/auth-data';
import { SignOutButton, UserIdentity, UserIdentitySkeleton, UserMenu } from '@javel/auth-feature';
import { Link } from '@javel/javel-router';
import { useTranslation } from '@javel/shared-i18n';
import { Button } from '@javel/shared-ui/components/button';
import {
  Popover,
  PopoverAnchor,
  PopoverClose,
  PopoverContent,
  PopoverTrigger,
} from '@javel/shared-ui/components/popover';
import { Skeleton } from '@javel/shared-ui/components/skeleton';
import { useState } from 'react';

import { HamburgerIcon } from './hamburger-icon.tsx';
import { navItemsFor } from './nav-items.ts';
import { SettingsLink } from './settings-link.tsx';

/** One placeholder per link of the signed-in navigation, the longest one. */
const NAV_PLACEHOLDERS = ['first', 'second'] as const;

const ACTIVE_LINK_PROPS = { 'aria-current': 'page', className: 'bg-muted' } as const;

/**
 * Top bar of every page. On mobile, a hamburger opens a full-page menu below
 * the bar; from `md` up, the links and the user menu sit in the bar itself.
 */
export function AppHeader() {
  const { t } = useTranslation('javel');
  // Until the session is known, placeholders stand in for what depends on it.
  const { isPending, session } = useSessionState();
  const navItems = navItemsFor(session);
  const [menuOpen, setMenuOpen] = useState(false);

  const closeMenu = () => {
    setMenuOpen(false);
  };

  return (
    <Popover open={menuOpen} onOpenChange={setMenuOpen}>
      <PopoverAnchor asChild>
        <header className="sticky top-0 z-50 border-b bg-background/95 backdrop-blur">
          <div className="mx-auto flex h-14 max-w-5xl items-center gap-4 px-4 md:px-6">
            <Link to="/" className="text-lg font-semibold" onClick={closeMenu}>
              {t('appName')}
            </Link>

            <nav aria-label={t('nav.label')} className="hidden items-center gap-1 md:flex">
              {isPending
                ? NAV_PLACEHOLDERS.map((key) => <Skeleton key={key} className="mx-3 h-4 w-20" />)
                : navItems.map((item) => (
                    <Button key={item.to} variant="ghost" size="sm" asChild>
                      <Link to={item.to} activeProps={ACTIVE_LINK_PROPS}>
                        {t(item.labelKey)}
                      </Link>
                    </Button>
                  ))}
            </nav>

            <div className="ml-auto hidden items-center md:flex">
              {isPending ? (
                <UserIdentitySkeleton className="px-2 py-1" />
              ) : session === null ? (
                <SettingsLink />
              ) : (
                <UserMenu user={session.user}>
                  <PopoverClose asChild>
                    <SettingsLink />
                  </PopoverClose>
                </UserMenu>
              )}
            </div>

            <PopoverTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="ml-auto md:hidden"
                aria-label={t(menuOpen ? 'nav.closeMenu' : 'nav.openMenu')}
              >
                <HamburgerIcon open={menuOpen} />
              </Button>
            </PopoverTrigger>
          </div>
        </header>
      </PopoverAnchor>

      <PopoverContent
        side="bottom"
        align="start"
        sideOffset={0}
        aria-label={t('nav.label')}
        className="h-(--radix-popover-content-available-height) w-(--radix-popover-content-available-width) rounded-none bg-background/95 p-0 shadow-none ring-0 backdrop-blur md:hidden"
      >
        <div className="flex h-full flex-col gap-6 overflow-y-auto px-4 py-6">
          <nav aria-label={t('nav.label')} className="flex flex-col gap-1">
            {isPending
              ? NAV_PLACEHOLDERS.map((key) => <Skeleton key={key} className="mx-2 my-3 h-7 w-40" />)
              : navItems.map((item) => (
                  <Link
                    key={item.to}
                    to={item.to}
                    activeProps={ACTIVE_LINK_PROPS}
                    className="rounded-md px-2 py-2 text-2xl font-medium"
                    onClick={closeMenu}
                  >
                    {t(item.labelKey)}
                  </Link>
                ))}
          </nav>

          <div className="mt-auto flex flex-col gap-4 border-t pt-4">
            <SettingsLink className="-mx-2 self-start" onClick={closeMenu} />
            {isPending ? (
              <div className="flex items-center justify-between gap-3">
                <UserIdentitySkeleton />
                <Skeleton className="h-8 w-28" />
              </div>
            ) : (
              session !== null && (
                <div className="flex items-center justify-between gap-3">
                  <UserIdentity user={session.user} />
                  <SignOutButton onSignedOut={closeMenu} />
                </div>
              )
            )}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
