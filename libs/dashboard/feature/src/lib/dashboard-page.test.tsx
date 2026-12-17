import { renderWithI18n } from '@javel/shared-i18n/testing';
import { screen } from '@testing-library/react';

import en from '../i18n/en.json';
import fr from '../i18n/fr.json';
import { DashboardPage } from './dashboard-page.tsx';

describe('DashboardPage', () => {
  it('shows its title in French', () => {
    renderWithI18n(<DashboardPage />, { resources: { dashboard: fr } });

    expect(screen.getByRole('heading', { level: 1, name: fr.title })).toBeInTheDocument();
  });

  it('shows its title in English', () => {
    renderWithI18n(<DashboardPage />, { resources: { dashboard: en }, locale: 'en' });

    expect(screen.getByRole('heading', { level: 1, name: en.title })).toBeInTheDocument();
  });
});
