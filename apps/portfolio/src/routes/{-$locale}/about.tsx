import { AboutPage } from '@javel/portfolio-about-feature';
import { AboutPageSkeleton } from '@javel/portfolio-about-feature/skeletons';
import { createFileRoute } from '@tanstack/react-router';

import { loadPageText, publicPageHead } from '../../page-head.ts';

export const Route = createFileRoute('/{-$locale}/about')({
  loader: ({ context }) => loadPageText(context.i18n, 'portfolioAbout'),
  head: ({ params, loaderData }) => publicPageHead('about', params.locale, loaderData),
  component: AboutPage,
  pendingComponent: AboutPageSkeleton,
});
