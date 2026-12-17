import { Outlet } from '@javel/javel-router';

import { AppHeader } from './app-header.tsx';

/** Top bar above the current page. */
export function AppLayout() {
  return (
    <>
      <AppHeader />
      <main className="mx-auto max-w-5xl px-4 py-6 md:px-6">
        <Outlet />
      </main>
    </>
  );
}
