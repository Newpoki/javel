import { renderWithI18n } from '@javel/shared-i18n/testing';
import { screen } from '@testing-library/react';

import en from '../i18n/en.json';
import fr from '../i18n/fr.json';
import { AccountantPage } from './accountant-page.tsx';

describe('AccountantPage', () => {
  it('shows its title in French', () => {
    renderWithI18n(<AccountantPage />, { resources: { accountant: fr } });

    expect(screen.getByRole('heading', { level: 1, name: fr.title })).toBeInTheDocument();
  });

  it('shows its title in English', () => {
    renderWithI18n(<AccountantPage />, { resources: { accountant: en }, locale: 'en' });

    expect(screen.getByRole('heading', { level: 1, name: en.title })).toBeInTheDocument();
  });
});
