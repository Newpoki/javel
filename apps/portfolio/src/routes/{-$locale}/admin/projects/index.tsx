import { AdminProjectsPage } from '@javel/portfolio-admin-feature';
import { AdminListSkeleton } from '@javel/portfolio-admin-feature/skeletons';
import { adminProjectsQueryOptions } from '@javel/portfolio-data';
import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/{-$locale}/admin/projects/')({
  // Read again after a change, rather than shown as it was.
  loader: ({ context }) => context.queryClient.fetchQuery(adminProjectsQueryOptions),
  component: AdminProjectsPage,
  pendingComponent: AdminListSkeleton,
});
