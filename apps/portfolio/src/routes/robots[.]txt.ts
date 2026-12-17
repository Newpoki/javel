import { robotsTxt } from '@javel/portfolio-utils';
import { createFileRoute } from '@tanstack/react-router';

import { SITE_URL } from '../site.ts';

export const Route = createFileRoute('/robots.txt')({
  server: {
    handlers: {
      GET: () =>
        new Response(robotsTxt(SITE_URL), {
          headers: { 'Content-Type': 'text/plain; charset=utf-8' },
        }),
    },
  },
});
