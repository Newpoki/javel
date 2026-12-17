import { Outlet } from '@javel/javel-router';
import { Toaster } from '@javel/shared-ui/components/sonner';
import { Suspense } from 'react';

import { AppHeader } from './app-header.tsx';
import { PageSkeleton } from './page-skeleton.tsx';

/**
 * Top-level layout: the bar stays mounted across navigations, so only the page
 * below it changes. Each part waits on its own for lazily loaded translations.
 * Toasts show at the top on every page.
 */
export function RootLayout() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <Suspense>
        <AppHeader />
      </Suspense>
      <main className="mx-auto max-w-5xl px-4 py-6 md:px-6">
        <Suspense fallback={<PageSkeleton />}>
          <Outlet />
        </Suspense>
      </main>
      <Toaster position="top-center" />
    </div>
  );
}
