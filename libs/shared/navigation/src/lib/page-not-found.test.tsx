import { createQueryClient } from '@javel/shared-data';
import { renderWithI18n } from '@javel/shared-i18n/testing';
import { RouterProvider } from '@javel/shared-router';
import { createTestRouter } from '@javel/shared-router/testing';
import { screen } from '@testing-library/react';

import fr from '../i18n/fr.json';
import { PageNotFound } from './page-not-found.tsx';

describe('PageNotFound', () => {
  it('tells the page does not exist and leads back home', async () => {
    const router = createTestRouter({
      context: { queryClient: createQueryClient() },
      root: PageNotFound,
    });

    renderWithI18n(<RouterProvider router={router} />, { resources: { navigation: fr } });

    expect(
      await screen.findByRole('heading', { level: 1, name: fr.pageNotFound.title }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: fr.pageNotFound.back })).toHaveAttribute('href', '/');
  });
});
