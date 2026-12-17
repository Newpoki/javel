import { Outlet, type RouteComponent } from '@javel/shared-router';
import { Toaster } from '@javel/shared-ui/components/sonner';
import { Suspense } from 'react';

import { AppHeader } from './app-header.tsx';
import type { NavigationConfig } from './navigation-config.ts';
import { PageSkeleton } from './page-skeleton.tsx';

/**
 * Creates the top-level layout of an application: the bar stays mounted
 * across navigations, so only the page below it changes. Each part waits on
 * its own for lazily loaded translations. Toasts show at the top on every page.
 */
export function createRootLayout(navigation: NavigationConfig): RouteComponent {
  return function RootLayout() {
    return (
      <div className="min-h-screen bg-background text-foreground">
        <Suspense>
          <AppHeader {...navigation} />
        </Suspense>
        <main className="mx-auto max-w-5xl px-4 py-6 md:px-6">
          <Suspense fallback={<PageSkeleton />}>
            <Outlet />
          </Suspense>
        </main>
        <Toaster position="top-center" />
      </div>
    );
  };
}
