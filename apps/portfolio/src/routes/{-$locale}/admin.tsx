import { AdminForbidden } from '@javel/portfolio-admin-feature';
import { AdminPageSkeleton } from '@javel/portfolio-admin-feature/skeletons';
import { PageError } from '@javel/shared-navigation';
import { ForbiddenError, requireAdmin } from '@javel/shared-router';
import { createFileRoute, Outlet, type ErrorComponentProps } from '@tanstack/react-router';

import { privatePageHead } from '../../page-head.ts';

/**
 * Parent of every page of the admin panel, for the owner only (`ADMIN_EMAILS` on
 * the API): its guard runs before the pages below load anything.
 */
export const Route = createFileRoute('/{-$locale}/admin')({
  // Rendered in the browser only: the session cookie never has to reach the
  // rendering server. Visitors go to the login page first.
  ssr: false,
  beforeLoad: requireAdmin,
  loader: async ({ context }) => {
    await context.i18n.loadNamespaces('portfolioAdmin');
    return context.i18n.t('title', { ns: 'portfolioAdmin' });
  },
  head: ({ loaderData }) => privatePageHead(loaderData),
  component: Outlet,
  errorComponent: AdminError,
  pendingComponent: AdminPageSkeleton,
});

function AdminError(props: ErrorComponentProps) {
  return props.error instanceof ForbiddenError ? <AdminForbidden /> : <PageError {...props} />;
}
