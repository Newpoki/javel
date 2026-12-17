import { Outlet } from '@javel/javel-router';

/** Layout of the pages reachable without being signed in. */
export function PublicLayout() {
  return <Outlet />;
}
