import { renderWithI18n } from '@javel/shared-i18n/testing';
import { screen } from '@testing-library/react';

import en from '../i18n/en.json';
import fr from '../i18n/fr.json';
import { ReferencesPage } from './references-page.tsx';

describe('ReferencesPage', () => {
  it('shows its title and description in French', () => {
    renderWithI18n(<ReferencesPage />, { resources: { portfolioReferences: fr } });

    expect(screen.getByRole('heading', { level: 1, name: fr.title })).toBeInTheDocument();
    expect(screen.getByText(fr.description)).toBeInTheDocument();
  });

  it('lists the people to contact with their role', () => {
    renderWithI18n(<ReferencesPage />, { resources: { portfolioReferences: fr } });

    expect(screen.getAllByRole('term').map((term) => term.textContent)).toEqual([
      'Damien Souquieres',
      'Michaël Haberzettel',
      'Lorenzo Gentilli',
    ]);
    expect(screen.getByText(fr.roles.frontEndArchitect)).toBeInTheDocument();
  });

  it('shows its title in English', () => {
    renderWithI18n(<ReferencesPage />, { resources: { portfolioReferences: en }, locale: 'en' });

    expect(screen.getByRole('heading', { level: 1, name: en.title })).toBeInTheDocument();
  });
});
