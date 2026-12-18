import { isPortfolioNotFound, projectQueryOptions } from '@javel/portfolio-data';
import { ProjectPage } from '@javel/portfolio-projects-feature';
import { ProjectPageSkeleton } from '@javel/portfolio-projects-feature/skeletons';
import { imagePath } from '@javel/portfolio-utils';
import { createFileRoute, notFound } from '@tanstack/react-router';

import { paramLocale, publicPageHead } from '../../../page-head.ts';

export const Route = createFileRoute('/{-$locale}/projects/$slug')({
  loader: async ({ context, params }) => {
    await context.i18n.loadNamespaces('portfolioProjects');
    try {
      const project = await context.queryClient.ensureQueryData(projectQueryOptions(params.slug));
      return {
        title: project.name,
        description: project.shortDescription[paramLocale(params.locale)],
        image: imagePath(project.imageId),
      };
    } catch (error) {
      throw isPortfolioNotFound(error) ? notFound() : error;
    }
  },
  head: ({ params, loaderData }) =>
    publicPageHead({ project: params.slug }, params.locale, loaderData, loaderData?.image),
  component: Project,
  pendingComponent: ProjectPageSkeleton,
});

function Project() {
  const { slug } = Route.useParams();
  return <ProjectPage slug={slug} />;
}
