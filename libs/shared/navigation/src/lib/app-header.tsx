import { useSessionState } from '@javel/auth-data';
import { SignOutButton, UserIdentity, UserIdentitySkeleton, UserMenu } from '@javel/auth-feature';
import { useTranslation } from '@javel/shared-i18n';
import { Link } from '@javel/shared-router';
import { Button } from '@javel/shared-ui/components/button';
import {
  Popover,
  PopoverAnchor,
  PopoverClose,
  PopoverContent,
  PopoverTrigger,
} from '@javel/shared-ui/components/popover';
import { Skeleton } from '@javel/shared-ui/components/skeleton';
import { useRef, useState } from 'react';

import { AllAppsLink } from './all-apps-link.tsx';
import { HamburgerIcon } from './hamburger-icon.tsx';
import { noItems, useSamePath, type NavigationConfig, type NavItem } from './navigation-config.ts';
import { SettingsLink } from './settings-link.tsx';
import { useScrollAway } from './use-scroll-away.ts';

const ACTIVE_LINK_PROPS = { 'aria-current': 'page', className: 'bg-muted' } as const;

/**
 * Top bar of every page of every application. On mobile, it scrolls away with
 * the page, comes back as soon as the page is scrolled up, and a hamburger opens
 * a full-page menu below it; from `md` up, it always shows, with the links and
 * the user menu in the bar itself.
 */
export function AppHeader({
  app,
  useItems = noItems,
  showAllApps = true,
  signOutTo = '/login',
  useLocalizePath = useSamePath,
}: NavigationConfig) {
  const { t } = useTranslation('navigation');
  const localize = useLocalizePath();
  // Until the session is known, placeholders stand in for what depends on it.
  const { isPending, session } = useSessionState();
  const items = useItems(session);
  // The application's links never wait for the session (public pages render
  // them on the server); only the sign-in link does.
  const navItems: readonly NavItem[] =
    !isPending && session === null
      ? [...items, { to: localize('/login'), label: t('nav.login') }]
      : items;
  const [menuOpen, setMenuOpen] = useState(false);
  const bar = useRef<HTMLElement>(null);
  useScrollAway(bar, menuOpen);

  const closeMenu = () => {
    setMenuOpen(false);
  };

  return (
    <Popover open={menuOpen} onOpenChange={setMenuOpen}>
      <PopoverAnchor asChild>
        <header
          ref={bar}
          data-slot="app-header"
          className="sticky top-0 z-50 border-b bg-background/95 backdrop-blur max-md:translate-y-[var(--app-header-offset,0px)]"
        >
          <div className="mx-auto flex h-14 max-w-5xl items-center gap-4 px-4 md:px-6">
            <Link to={localize('/')} className="text-lg font-semibold" onClick={closeMenu}>
              {t(`apps.${app}.name`)}
            </Link>

            <nav aria-label={t('nav.label')} className="hidden items-center gap-1 md:flex">
              {navItems.map((item) => (
                <Button key={item.to} variant="ghost" size="sm" asChild>
                  <Link to={item.to} activeProps={ACTIVE_LINK_PROPS}>
                    {item.label}
                  </Link>
                </Button>
              ))}
            </nav>

            <div className="ml-auto hidden items-center md:flex">
              {isPending ? (
                <UserIdentitySkeleton className="px-2 py-1" />
              ) : session === null ? (
                <>
                  {/* Only its icon until the bar has room for every label. */}
                  {showAllApps && <AllAppsLink className="max-lg:[&>span]:sr-only" />}
                  <SettingsLink to={localize('/settings')} />
                </>
              ) : (
                <UserMenu user={session.user} signOutTo={localize(signOutTo)}>
                  {showAllApps && <AllAppsLink />}
                  <PopoverClose asChild>
                    <SettingsLink to={localize('/settings')} />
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
            {navItems.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                activeProps={ACTIVE_LINK_PROPS}
                className="rounded-md px-2 py-2 text-2xl font-medium"
                onClick={closeMenu}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="mt-auto flex flex-col gap-4 border-t pt-4">
            {showAllApps && <AllAppsLink className="-mx-2 self-start" onClick={closeMenu} />}
            <SettingsLink
              to={localize('/settings')}
              className="-mx-2 self-start"
              onClick={closeMenu}
            />
            {isPending ? (
              <div className="flex items-center justify-between gap-3">
                <UserIdentitySkeleton />
                <Skeleton className="h-8 w-28" />
              </div>
            ) : (
              session !== null && (
                <div className="flex items-center justify-between gap-3">
                  <UserIdentity user={session.user} />
                  <SignOutButton onSignedOut={closeMenu} to={localize(signOutTo)} />
                </div>
              )
            )}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
