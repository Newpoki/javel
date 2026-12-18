import { fetchProjects } from '@javel/portfolio-data';
import { sitemapXml } from '@javel/portfolio-utils';
import { createFileRoute } from '@tanstack/react-router';

import { SITE_URL } from '../site.ts';

export const Route = createFileRoute('/sitemap.xml')({
  server: {
    handlers: {
      GET: async () => {
        // Without the API, the other pages are still worth listing.
        const projects = await fetchProjects().catch(() => []);
        const slugs = projects.map(({ slug }) => slug);
        return new Response(sitemapXml(SITE_URL, slugs), {
          headers: { 'Content-Type': 'application/xml; charset=utf-8' },
        });
      },
    },
  },
});
