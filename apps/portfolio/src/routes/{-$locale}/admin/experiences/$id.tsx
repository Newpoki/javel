import { EditExperiencePage } from '@javel/portfolio-admin-feature';
import { AdminFormSkeleton } from '@javel/portfolio-admin-feature/skeletons';
import { adminExperienceQueryOptions, isPortfolioNotFound } from '@javel/portfolio-data';
import { createFileRoute, notFound } from '@tanstack/react-router';

export const Route = createFileRoute('/{-$locale}/admin/experiences/$id')({
  loader: async ({ context, params }) => {
    try {
      await context.queryClient.fetchQuery(adminExperienceQueryOptions(params.id));
    } catch (error) {
      throw isPortfolioNotFound(error) ? notFound() : error;
    }
  },
  component: EditExperience,
  pendingComponent: AdminFormSkeleton,
});

function EditExperience() {
  const { id } = Route.useParams();
  return <EditExperiencePage id={id} />;
}
