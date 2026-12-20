import { renderWithI18n } from '@javel/shared-i18n/testing';
import navigationEn from '@javel/shared-navigation/i18n/en.json';
import navigationFr from '@javel/shared-navigation/i18n/fr.json';
import { screen, within } from '@testing-library/react';

import en from '../i18n/en.json';
import fr from '../i18n/fr.json';
import { AppsPage } from './apps-page.tsx';

describe('AppsPage', () => {
  it('links to every application but the hub, in French', () => {
    renderWithI18n(<AppsPage />, { resources: { hub: fr, navigation: navigationFr } });

    expect(screen.getByRole('heading', { level: 1, name: fr.title })).toBeInTheDocument();
    const links = within(screen.getByRole('list')).getAllByRole('link');
    expect(links.map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
      ['Courses', 'http://localhost:4201'],
      ['Portfolio', 'http://localhost:4202'],
      ['Comptabilité', 'http://localhost:4203'],
      ['Ménage', 'http://localhost:4204'],
    ]);
    expect(screen.getByText(navigationFr.apps.groceries.description)).toBeInTheDocument();
  });

  it('shows the image of every application', () => {
    const { container } = renderWithI18n(<AppsPage />, {
      resources: { hub: fr, navigation: navigationFr },
    });

    const images = [...container.querySelectorAll('img')].map((image) => image.src);
    expect(images).toEqual([
      expect.stringContaining('groceries.png'),
      expect.stringContaining('portfolio.png'),
      expect.stringContaining('accountant.png'),
      expect.stringContaining('tidy.png'),
    ]);
  });

  it('shows its title in English', () => {
    renderWithI18n(<AppsPage />, {
      resources: { hub: en, navigation: navigationEn },
      locale: 'en',
    });

    expect(screen.getByRole('heading', { level: 1, name: en.title })).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: navigationEn.apps.groceries.name }),
    ).toBeInTheDocument();
  });
});
