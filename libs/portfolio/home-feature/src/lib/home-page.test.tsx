import { renderWithI18n } from '@javel/shared-i18n/testing';
import { screen } from '@testing-library/react';

import en from '../i18n/en.json';
import fr from '../i18n/fr.json';
import { HomePage } from './home-page.tsx';

describe('HomePage', () => {
  it('introduces the owner in French', () => {
    renderWithI18n(<HomePage />, { resources: { portfolioHome: fr } });

    expect(screen.getByRole('heading', { level: 1, name: fr.heading })).toBeInTheDocument();
    expect(screen.getByText(fr.jobTitle)).toBeInTheDocument();
    expect(screen.getByText(fr.intro)).toBeInTheDocument();
  });

  it('offers to download the resume, in English too', () => {
    renderWithI18n(<HomePage />, { resources: { portfolioHome: en }, locale: 'en' });

    const link = screen.getByRole('link', { name: en.downloadResume });
    expect(link).toHaveAttribute('href', '/resume.pdf');
    expect(link).toHaveAttribute('download');
  });
});
