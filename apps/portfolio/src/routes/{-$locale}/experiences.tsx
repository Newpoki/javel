import { experiencesQueryOptions } from '@javel/portfolio-data';
import { ExperiencesPage } from '@javel/portfolio-experiences-feature';
import { ExperiencesPageSkeleton } from '@javel/portfolio-experiences-feature/skeletons';
import { createFileRoute } from '@tanstack/react-router';

import { loadPageText, publicPageHead } from '../../page-head.ts';

export const Route = createFileRoute('/{-$locale}/experiences')({
  loader: async ({ context }) => {
    const [text] = await Promise.all([
      loadPageText(context.i18n, 'portfolioExperiences'),
      context.queryClient.ensureQueryData(experiencesQueryOptions),
    ]);
    return text;
  },
  head: ({ params, loaderData }) => publicPageHead('experiences', params.locale, loaderData),
  component: ExperiencesPage,
  pendingComponent: ExperiencesPageSkeleton,
});
