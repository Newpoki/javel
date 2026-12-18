import { projectsQueryOptions } from '@javel/portfolio-data';
import { ProjectsPage } from '@javel/portfolio-projects-feature';
import { ProjectsPageSkeleton } from '@javel/portfolio-projects-feature/skeletons';
import { createFileRoute } from '@tanstack/react-router';

import { loadPageText, publicPageHead } from '../../../page-head.ts';

export const Route = createFileRoute('/{-$locale}/projects/')({
  loader: async ({ context }) => {
    const [text] = await Promise.all([
      loadPageText(context.i18n, 'portfolioProjects'),
      context.queryClient.ensureQueryData(projectsQueryOptions),
    ]);
    return text;
  },
  head: ({ params, loaderData }) => publicPageHead('projects', params.locale, loaderData),
  component: ProjectsPage,
  pendingComponent: ProjectsPageSkeleton,
});
