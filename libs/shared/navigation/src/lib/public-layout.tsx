import { Outlet } from '@javel/shared-router';

/** Layout of the pages reachable without being signed in. */
export function PublicLayout() {
  return <Outlet />;
}
