import { sitemapXml } from '@javel/portfolio-utils';
import { createFileRoute } from '@tanstack/react-router';

import { SITE_URL } from '../site.ts';

export const Route = createFileRoute('/sitemap.xml')({
  server: {
    handlers: {
      GET: () =>
        new Response(sitemapXml(SITE_URL), {
          headers: { 'Content-Type': 'application/xml; charset=utf-8' },
        }),
    },
  },
});
