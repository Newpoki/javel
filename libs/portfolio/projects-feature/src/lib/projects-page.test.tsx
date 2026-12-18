import { projectQueryOptions, projectsQueryOptions } from '@javel/portfolio-data';
import type { Project } from '@javel/portfolio-utils';
import { testProject } from '@javel/portfolio-utils/testing';
import { createQueryClient, QueryClientProvider } from '@javel/shared-data';
import { renderWithI18n } from '@javel/shared-i18n/testing';
import { RouterProvider } from '@javel/shared-router';
import { createTestRouter } from '@javel/shared-router/testing';
import { screen } from '@testing-library/react';

import en from '../i18n/en.json';
import fr from '../i18n/fr.json';
import { ProjectPage } from './project-page.tsx';
import { ProjectsPage } from './projects-page.tsx';

const RESOURCES = { fr: { portfolioProjects: fr }, en: { portfolioProjects: en } };

/** Renders a page whose route already loaded `projects`. */
function renderPage(page: () => React.ReactNode, projects: Project[], locale: 'fr' | 'en' = 'fr') {
  const queryClient = createQueryClient();
  queryClient.setQueryData(projectsQueryOptions.queryKey, projects);
  for (const project of projects) {
    queryClient.setQueryData(projectQueryOptions(project.slug).queryKey, project);
  }
  const router = createTestRouter({ context: { queryClient }, root: page });
  renderWithI18n(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
    { resources: RESOURCES[locale], locale },
  );
}

const EnginePage = () => <ProjectPage slug="engine" />;

describe('ProjectsPage', () => {
  it('lists the projects, marking the favorites and linking to their page', async () => {
    renderPage(ProjectsPage, [
      testProject({ id: 'loom', slug: 'loom', name: 'Loom', isFavorite: true }),
      testProject(),
    ]);

    expect(await screen.findByRole('heading', { level: 1, name: fr.title })).toBeInTheDocument();
    expect(screen.getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual([
      '/projects/loom',
      '/projects/engine',
    ]);
    expect(screen.getAllByRole('img', { name: fr.favorite })).toHaveLength(1);
    expect(screen.getAllByText('Une machine à calculer.')).toHaveLength(2);
    expect(screen.getAllByRole('img', { name: 'Screenshot of the engine' })[0]).toHaveAttribute(
      'src',
      '/api/portfolio/images/image-1',
    );
  });

  it('keeps the language of the page in the texts and links', async () => {
    renderPage(ProjectsPage, [testProject()], 'en');

    expect(await screen.findByRole('link', { name: 'Analytical Engine' })).toHaveAttribute(
      'href',
      '/en/projects/engine',
    );
    expect(screen.getByText('A calculating machine.')).toBeInTheDocument();
  });

  it('tells when there is no project', async () => {
    renderPage(ProjectsPage, []);

    expect(await screen.findByText(fr.empty)).toBeInTheDocument();
  });
});

describe('ProjectPage', () => {
  it('describes the project and what it is made with', async () => {
    renderPage(EnginePage, [testProject()]);

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Analytical Engine' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Calcule les nombres de Bernoulli.')).toBeInTheDocument();
    expect(screen.getByText('1 mars 2024')).toBeInTheDocument();
    expect(screen.getByText(fr.sheet.framework).nextSibling).toHaveTextContent('TanStack Start');
    expect(screen.getByText(fr.sheet.bundler).nextSibling).toHaveTextContent('Vite');
  });

  it('shows the links the project has, even when there is only one', async () => {
    renderPage(EnginePage, [testProject()]);

    expect(await screen.findByRole('link', { name: fr.links.github })).toHaveAttribute(
      'href',
      'https://github.com/ada/engine',
    );
    expect(screen.queryByRole('link', { name: fr.links.website })).not.toBeInTheDocument();
  });
});
