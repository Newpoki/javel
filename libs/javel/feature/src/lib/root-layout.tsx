import { Outlet } from '@javel/javel-router';
import { Suspense } from 'react';

import { AppHeader } from './app-header.tsx';

/**
 * Top-level layout: the bar stays mounted across navigations, so only the page
 * below it changes. Each part waits on its own for lazily loaded translations.
 */
export function RootLayout() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <Suspense>
        <AppHeader />
      </Suspense>
      <main className="mx-auto max-w-5xl px-4 py-6 md:px-6">
        <Suspense>
          <Outlet />
        </Suspense>
      </main>
    </div>
  );
}
