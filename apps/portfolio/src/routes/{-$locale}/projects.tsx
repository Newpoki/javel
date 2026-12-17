import { ProjectsPage } from '@javel/portfolio-projects-feature';
import { ProjectsPageSkeleton } from '@javel/portfolio-projects-feature/skeletons';
import { createFileRoute } from '@tanstack/react-router';

import { loadPageText, publicPageHead } from '../../page-head.ts';

export const Route = createFileRoute('/{-$locale}/projects')({
  loader: ({ context }) => loadPageText(context.i18n, 'portfolioProjects'),
  head: ({ params, loaderData }) => publicPageHead('projects', params.locale, loaderData),
  component: ProjectsPage,
  pendingComponent: ProjectsPageSkeleton,
});
