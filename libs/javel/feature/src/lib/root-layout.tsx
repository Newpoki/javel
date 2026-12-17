import { Outlet } from '@javel/javel-router';
import { Suspense } from 'react';

/** Top-level layout: waits for lazily loaded translations and pages. */
export function RootLayout() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <Suspense>
        <Outlet />
      </Suspense>
    </div>
  );
}
