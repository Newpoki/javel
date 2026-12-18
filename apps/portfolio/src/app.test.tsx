import { mockAdminSession, mockSession } from '@javel/auth-data/mocks';
import { createPortfolioMocks } from '@javel/portfolio-data/mocks';
import { testExperience, testProject } from '@javel/portfolio-utils/testing';
import { createMemoryHistory, RouterProvider } from '@tanstack/react-router';
import { act, screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { createRoot, type Root } from 'react-dom/client';

import { getRouter } from './router.tsx';

const mocks = createPortfolioMocks({
  projects: [testProject()],
  experiences: [testExperience()],
});
const server = setupServer(
  http.get('/api/auth/get-session', () => HttpResponse.json(null)),
  ...mocks.handlers,
);

/** Every page of the admin panel, with its title. */
const ADMIN_PAGES = [
  ['/admin', 'Administration'],
  ['/admin/projects', 'Projets'],
  ['/admin/projects/new', 'Nouveau projet'],
  ['/admin/projects/project-1', 'Modifier le projet'],
  ['/admin/experiences', 'Expériences'],
  ['/admin/experiences/new', 'Nouvelle expérience'],
  ['/admin/experiences/experience-1', 'Modifier l’expérience'],
] as const;

beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
});
let root: Root | undefined;

afterEach(() => {
  act(() => {
    root?.unmount();
  });
  server.resetHandlers();
  mocks.adminCalls.length = 0;
});
afterAll(() => {
  server.close();
});

/** Renders the whole document, as in the browser once hydrated. */
async function renderAppAt(path: string) {
  const router = await getRouter({ history: createMemoryHistory({ initialEntries: [path] }) });
  const documentRoot = createRoot(document);
  root = documentRoot;
  act(() => {
    documentRoot.render(<RouterProvider router={router} />);
  });
  return router;
}

function signInAs(session: typeof mockSession | typeof mockAdminSession) {
  server.use(http.get('/api/auth/get-session', () => HttpResponse.json(session)));
}

describe('Portfolio application', () => {
  it('shows the pages to visitors, offering to sign in', async () => {
    await renderAppAt('/projects');

    expect(await screen.findByRole('heading', { level: 1, name: 'Projets' })).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'Expériences' })[0]).toHaveAttribute(
      'href',
      '/experiences',
    );
    expect(await screen.findByRole('link', { name: 'Se connecter' })).toHaveAttribute(
      'href',
      '/login',
    );
    expect(screen.queryByRole('link', { name: 'Administration' })).not.toBeInTheDocument();
  });

  it('keeps the language of the page in the links', async () => {
    await renderAppAt('/en/projects');

    expect(await screen.findByRole('heading', { level: 1, name: 'Projects' })).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'About' })[0]).toHaveAttribute('href', '/en/about');
    expect(await screen.findByRole('link', { name: 'Sign in' })).toHaveAttribute(
      'href',
      '/en/login',
    );
    expect(screen.getByRole('link', { name: 'Portfolio' })).toHaveAttribute('href', '/en');
  });

  it.each(ADMIN_PAGES)('sends visitors of %s to the login page', async (path) => {
    const router = await renderAppAt(path);

    expect(await screen.findByRole('heading', { level: 1, name: 'Connexion' })).toBeInTheDocument();
    expect(router.state.location.search).toEqual({ redirect: path });
    expect(mocks.adminCalls).toEqual([]);
  });

  it.each(ADMIN_PAGES)('turns signed-in users who are not the owner away from %s', async (path) => {
    signInAs(mockSession);

    await renderAppAt(path);

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Accès refusé' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Administration' })).not.toBeInTheDocument();
    expect(mocks.adminCalls).toEqual([]);
  });

  it.each(ADMIN_PAGES)('opens %s to the owner, and links to the panel', async (path, title) => {
    signInAs(mockAdminSession);

    await renderAppAt(path);

    expect(await screen.findByRole('heading', { level: 1, name: title })).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'Administration' })[0]).toHaveAttribute(
      'href',
      '/admin',
    );
  });
});
