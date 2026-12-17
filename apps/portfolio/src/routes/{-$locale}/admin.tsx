import { AdminForbidden, AdminPage } from '@javel/portfolio-admin-feature';
import { AdminPageSkeleton } from '@javel/portfolio-admin-feature/skeletons';
import { requireSession } from '@javel/shared-router';
import { createFileRoute } from '@tanstack/react-router';

import { privatePageHead } from '../../page-head.ts';

export const Route = createFileRoute('/{-$locale}/admin')({
  // Rendered in the browser only: the session cookie never has to reach the
  // rendering server. Visitors go to the login page first.
  ssr: false,
  beforeLoad: requireSession,
  loader: async ({ context }) => {
    await context.i18n.loadNamespaces('portfolioAdmin');
    return context.i18n.t('title', { ns: 'portfolioAdmin' });
  },
  head: ({ loaderData }) => privatePageHead(loaderData),
  component: Admin,
  pendingComponent: AdminPageSkeleton,
});

/** The admin panel, for the owner only (`ADMIN_EMAILS` on the API). */
function Admin() {
  const { session } = Route.useRouteContext();
  return session.user.isAdmin ? <AdminPage /> : <AdminForbidden />;
}
