import { Outlet } from '@javel/javel-router';

import { AppHeader } from './app-header.tsx';

/** Layout of the pages reachable without being signed in. */
export function PublicLayout() {
  return (
    <>
      <AppHeader />
      <main className="mx-auto max-w-5xl p-6">
        <Outlet />
      </main>
    </>
  );
}
