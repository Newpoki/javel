import { createQueryClient } from '@javel/shared-data';
import { renderWithI18n } from '@javel/shared-i18n/testing';
import { RouterProvider } from '@javel/shared-router';
import { createTestRouter } from '@javel/shared-router/testing';
import { screen } from '@testing-library/react';

import en from '../i18n/en.json';
import fr from '../i18n/fr.json';
import { AdminForbidden } from './admin-forbidden.tsx';
import { AdminPage } from './admin-page.tsx';

describe('AdminPage', () => {
  it.each([
    ['fr', fr, '/admin/projects'],
    ['en', en, '/en/admin/projects'],
  ] as const)('links to what can be edited (%s)', async (locale, translations, path) => {
    const router = createTestRouter({
      context: { queryClient: createQueryClient() },
      root: AdminPage,
    });

    renderWithI18n(<RouterProvider router={router} />, {
      resources: { portfolioAdmin: translations },
      locale,
    });

    expect(
      await screen.findByRole('heading', { level: 1, name: translations.title }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: translations.projects.title })).toHaveAttribute(
      'href',
      path,
    );
  });
});

describe('AdminForbidden', () => {
  it('tells the page is reserved and leads back home', async () => {
    const router = createTestRouter({
      context: { queryClient: createQueryClient() },
      root: AdminForbidden,
    });

    renderWithI18n(<RouterProvider router={router} />, { resources: { portfolioAdmin: fr } });

    expect(
      await screen.findByRole('heading', { level: 1, name: fr.forbidden.title }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: fr.forbidden.back })).toHaveAttribute('href', '/');
  });
});
