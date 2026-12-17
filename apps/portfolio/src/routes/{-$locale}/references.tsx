import { ReferencesPage } from '@javel/portfolio-references-feature';
import { ReferencesPageSkeleton } from '@javel/portfolio-references-feature/skeletons';
import { createFileRoute } from '@tanstack/react-router';

import { loadPageText, publicPageHead } from '../../page-head.ts';

export const Route = createFileRoute('/{-$locale}/references')({
  loader: ({ context }) => loadPageText(context.i18n, 'portfolioReferences'),
  head: ({ params, loaderData }) => publicPageHead('references', params.locale, loaderData),
  component: ReferencesPage,
  pendingComponent: ReferencesPageSkeleton,
});
