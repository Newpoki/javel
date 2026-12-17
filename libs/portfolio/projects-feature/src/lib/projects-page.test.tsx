import { renderWithI18n } from '@javel/shared-i18n/testing';
import { screen } from '@testing-library/react';

import en from '../i18n/en.json';
import fr from '../i18n/fr.json';
import { ProjectsPage } from './projects-page.tsx';

describe('ProjectsPage', () => {
  it('shows its title and description in French', () => {
    renderWithI18n(<ProjectsPage />, { resources: { portfolioProjects: fr } });

    expect(screen.getByRole('heading', { level: 1, name: fr.title })).toBeInTheDocument();
    expect(screen.getByText(fr.description)).toBeInTheDocument();
  });

  it('shows its title in English', () => {
    renderWithI18n(<ProjectsPage />, { resources: { portfolioProjects: en }, locale: 'en' });

    expect(screen.getByRole('heading', { level: 1, name: en.title })).toBeInTheDocument();
  });
});
