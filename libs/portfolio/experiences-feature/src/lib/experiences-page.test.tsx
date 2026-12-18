import { experiencesQueryOptions } from '@javel/portfolio-data';
import type { Experience } from '@javel/portfolio-utils';
import { testExperience } from '@javel/portfolio-utils/testing';
import { createQueryClient, QueryClientProvider } from '@javel/shared-data';
import { renderWithI18n } from '@javel/shared-i18n/testing';
import { screen } from '@testing-library/react';

import en from '../i18n/en.json';
import fr from '../i18n/fr.json';
import { ExperiencesPage } from './experiences-page.tsx';

const RESOURCES = { fr: { portfolioExperiences: fr }, en: { portfolioExperiences: en } };

/** Renders the page once its route loaded `experiences`. */
function renderPage(experiences: Experience[], locale: 'fr' | 'en' = 'fr') {
  const queryClient = createQueryClient();
  queryClient.setQueryData(experiencesQueryOptions.queryKey, experiences);
  renderWithI18n(
    <QueryClientProvider client={queryClient}>
      <ExperiencesPage />
    </QueryClientProvider>,
    { resources: RESOURCES[locale], locale },
  );
}

describe('ExperiencesPage', () => {
  it('lists the experiences in order, with their dates and place', () => {
    renderPage([
      testExperience({ id: 'now', company: 'Loom Ltd', startedOn: '2023-09-01', endedOn: null }),
      testExperience(),
    ]);

    expect(screen.getByRole('heading', { level: 1, name: fr.title })).toBeInTheDocument();
    const [current, past] = screen.getAllByRole('listitem');
    expect(current).toHaveTextContent('Loom Ltd');
    expect(current).toHaveTextContent(`1 septembre 2023 – ${fr.today}`);
    expect(past).toHaveTextContent('6 janvier 2020 – 30 juin 2023');
    expect(past).toHaveTextContent('London, GB');
    expect(past).toHaveTextContent('Des cartes perforées.');
  });

  it('is written in English too', () => {
    renderPage([testExperience()], 'en');

    expect(screen.getByRole('heading', { level: 1, name: en.title })).toBeInTheDocument();
    expect(screen.getByText('Punched cards.')).toBeInTheDocument();
  });

  it('tells when there is no experience', () => {
    renderPage([]);

    expect(screen.getByText(fr.empty)).toBeInTheDocument();
  });
});
