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
  it('shows its title in French and in English', () => {
    const { unmount } = renderWithI18n(<AdminPage />, { resources: { portfolioAdmin: fr } });
    expect(screen.getByRole('heading', { level: 1, name: fr.title })).toBeInTheDocument();
    unmount();

    renderWithI18n(<AdminPage />, { resources: { portfolioAdmin: en }, locale: 'en' });
    expect(screen.getByRole('heading', { level: 1, name: en.title })).toBeInTheDocument();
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
