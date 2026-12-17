import { ExperiencesPage } from '@javel/portfolio-experiences-feature';
import { ExperiencesPageSkeleton } from '@javel/portfolio-experiences-feature/skeletons';
import { createFileRoute } from '@tanstack/react-router';

import { loadPageText, publicPageHead } from '../../page-head.ts';

export const Route = createFileRoute('/{-$locale}/experiences')({
  loader: ({ context }) => loadPageText(context.i18n, 'portfolioExperiences'),
  head: ({ params, loaderData }) => publicPageHead('experiences', params.locale, loaderData),
  component: ExperiencesPage,
  pendingComponent: ExperiencesPageSkeleton,
});
