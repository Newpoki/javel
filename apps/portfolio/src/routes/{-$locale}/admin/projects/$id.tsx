import { EditProjectPage } from '@javel/portfolio-admin-feature';
import { AdminFormSkeleton } from '@javel/portfolio-admin-feature/skeletons';
import { adminProjectQueryOptions, isPortfolioNotFound } from '@javel/portfolio-data';
import { createFileRoute, notFound } from '@tanstack/react-router';

export const Route = createFileRoute('/{-$locale}/admin/projects/$id')({
  loader: async ({ context, params }) => {
    try {
      await context.queryClient.fetchQuery(adminProjectQueryOptions(params.id));
    } catch (error) {
      throw isPortfolioNotFound(error) ? notFound() : error;
    }
  },
  component: EditProject,
  pendingComponent: AdminFormSkeleton,
});

function EditProject() {
  const { id } = Route.useParams();
  return <EditProjectPage id={id} />;
}
