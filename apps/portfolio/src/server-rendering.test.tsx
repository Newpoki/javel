// @vitest-environment node
import { createPortfolioMocks } from '@javel/portfolio-data/mocks';
import { testExperience, testProject } from '@javel/portfolio-utils/testing';
import { createRequestHandler, defaultRenderHandler } from '@tanstack/react-router/ssr/server';
import { setupServer } from 'msw/node';

import { getRouter } from './router.tsx';

const mocks = createPortfolioMocks({
  projects: [testProject()],
  experiences: [testExperience()],
});
const server = setupServer(...mocks.handlers);

beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
});
afterAll(() => {
  server.close();
});

/** Renders a page as the server does for a request, without a browser. */
async function renderOnServer(path: string): Promise<{ status: number; html: string }> {
  const router = await getRouter();
  const handle = createRequestHandler({
    createRouter: () => router,
    request: new Request(`http://localhost:4202${path}`),
  });
  // The handler is typed for any router; the portfolio's is one, created by `new Router`.
  // oxlint-disable-next-line typescript/no-unsafe-class-instance-assignment
  const response = await handle(defaultRenderHandler);
  return { status: response.status, html: await response.text() };
}

describe('server rendering', () => {
  it('renders a page in French, with its title, description and translations', async () => {
    const { status, html } = await renderOnServer('/projects');

    expect(status).toBe(200);
    expect(html).toContain('<html lang="fr"');
    expect(html).toContain('<title>Projets · Jason Savelli</title>');
    expect(html).toContain(
      '<meta name="description" content="Quelques projets personnels que j’ai conçus et réalisés."/>',
    );
    expect(html).toContain('<link rel="canonical" href="http://localhost:4202/projects"/>');
    expect(html).toContain(
      '<link rel="alternate" hrefLang="en" href="http://localhost:4202/en/projects"/>',
    );
    expect(html).toContain('<meta property="og:title" content="Projets · Jason Savelli"/>');
    expect(html).toMatch(/<h1[^>]*>Projets<\/h1>/u);
    expect(html).toContain('Une machine à calculer.');
  });

  it('renders a project with its own description and preview image', async () => {
    const { status, html } = await renderOnServer('/en/projects/engine');

    expect(status).toBe(200);
    expect(html).toContain('<title>Analytical Engine · Jason Savelli</title>');
    expect(html).toContain('<meta name="description" content="A calculating machine."/>');
    expect(html).toContain(
      '<meta property="og:image" content="http://localhost:4202/api/portfolio/images/image-1"/>',
    );
    expect(html).toContain('Computes Bernoulli numbers.');
  });

  it('renders the experiences', async () => {
    const { html } = await renderOnServer('/en/experiences');

    expect(html).toMatch(/<h2[^>]*>Babbage &amp; Co<\/h2>/u);
    expect(html).toContain('<p>Punched cards.</p>');
  });

  it('answers 404 for an unknown project', async () => {
    const { status, html } = await renderOnServer('/projects/unknown');

    expect(status).toBe(404);
    expect(html).toMatch(/<h1[^>]*>Page introuvable<\/h1>/u);
  });

  it('renders the English page under /en', async () => {
    const { html } = await renderOnServer('/en/about');

    expect(html).toContain('<html lang="en"');
    expect(html).toContain('<title>About · Jason Savelli</title>');
    expect(html).toContain('<link rel="canonical" href="http://localhost:4202/en/about"/>');
    expect(html).toMatch(/<h1[^>]*>Front-end and guitar<\/h1>/u);
    expect(html).toContain('I was born on the 24th of December 1996');
    expect(html).toContain('aria-label="Main navigation"');
  });

  it('describes the owner on the home page', async () => {
    const { html } = await renderOnServer('/');

    const jsonLd = /<script type="application\/ld\+json">(.*?)<\/script>/u.exec(html)?.[1];
    expect(JSON.parse(jsonLd ?? 'null')).toMatchObject({
      '@type': 'Person',
      name: 'Jason Savelli',
      jobTitle: 'Senior front-end software engineer',
    });
  });

  it('applies the stored theme before the first paint', async () => {
    const { html } = await renderOnServer('/');

    expect(html).toMatch(/<head>.*localStorage\.getItem\('javel\.theme'\).*<\/head>/su);
  });

  it('keeps one address per page: /fr redirects to the unprefixed page', async () => {
    const { status } = await renderOnServer('/fr/about');

    expect(status).toBe(301);
  });

  it('answers 404 for an unknown language or page', async () => {
    const { status, html } = await renderOnServer('/de/about');

    expect(status).toBe(404);
    expect(html).toMatch(/<h1[^>]*>Page introuvable<\/h1>/u);
  });

  it('keeps the admin panel out of search engines and off the server', async () => {
    const { status, html } = await renderOnServer('/admin');

    expect(status).toBe(200);
    expect(html).toContain('<meta name="robots" content="noindex"/>');
    expect(html).not.toContain('Administration</h1>');
  });
});
