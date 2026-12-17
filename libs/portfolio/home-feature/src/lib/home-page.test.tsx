import { renderWithI18n } from '@javel/shared-i18n/testing';
import { screen } from '@testing-library/react';

import en from '../i18n/en.json';
import fr from '../i18n/fr.json';
import { HomePage } from './home-page.tsx';

describe('HomePage', () => {
  it('shows its title and description in French', () => {
    renderWithI18n(<HomePage />, { resources: { portfolioHome: fr } });

    expect(screen.getByRole('heading', { level: 1, name: fr.heading })).toBeInTheDocument();
    expect(screen.getByText(fr.description)).toBeInTheDocument();
  });

  it('shows its title in English', () => {
    renderWithI18n(<HomePage />, { resources: { portfolioHome: en }, locale: 'en' });

    expect(screen.getByRole('heading', { level: 1, name: en.heading })).toBeInTheDocument();
  });
});
