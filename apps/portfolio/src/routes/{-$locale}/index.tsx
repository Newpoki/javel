import { HomePage } from '@javel/portfolio-home-feature';
import { HomePageSkeleton } from '@javel/portfolio-home-feature/skeletons';
import { personJsonLd } from '@javel/portfolio-utils';
import { createFileRoute } from '@tanstack/react-router';

import { loadPageText, publicPageHead } from '../../page-head.ts';
import { OWNER, SITE_URL } from '../../site.ts';

export const Route = createFileRoute('/{-$locale}/')({
  loader: async ({ context }) => ({
    ...(await loadPageText(context.i18n, 'portfolioHome')),
    jobTitle: context.i18n.t('jobTitle', { ns: 'portfolioHome' }),
  }),
  head: ({ params, loaderData }) => ({
    ...publicPageHead('home', params.locale, loaderData),
    // Who the portfolio is about, for search engines and job boards.
    scripts: [
      {
        type: 'application/ld+json',
        children: JSON.stringify(
          personJsonLd({
            siteUrl: SITE_URL,
            name: OWNER.name,
            jobTitle: loaderData?.jobTitle ?? '',
            description: loaderData?.description ?? '',
            sameAs: OWNER.sameAs,
          }),
        ),
      },
    ],
  }),
  component: HomePage,
  pendingComponent: HomePageSkeleton,
});
