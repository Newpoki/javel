import { AdminExperiencesPage } from '@javel/portfolio-admin-feature';
import { AdminListSkeleton } from '@javel/portfolio-admin-feature/skeletons';
import { experiencesQueryOptions } from '@javel/portfolio-data';
import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/{-$locale}/admin/experiences/')({
  // Read again after a change, rather than shown as it was.
  loader: ({ context }) => context.queryClient.fetchQuery(experiencesQueryOptions),
  component: AdminExperiencesPage,
  pendingComponent: AdminListSkeleton,
});
