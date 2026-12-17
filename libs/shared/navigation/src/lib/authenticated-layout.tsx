import { Outlet } from '@javel/shared-router';

/** Layout of the pages that require a signed-in user. */
export function AuthenticatedLayout() {
  return <Outlet />;
}
