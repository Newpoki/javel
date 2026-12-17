import { mockSession } from '@javel/auth-data/mocks';
import { createAppRouter, createMemoryHistory, RouterProvider } from '@javel/javel-router';
import { createQueryClient, QueryClientProvider } from '@javel/shared-data';
import { I18nProvider } from '@javel/shared-i18n';
import { createTestI18n } from '@javel/shared-i18n/testing';
import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

import fr from '../i18n/fr.json';
import { UserMenu } from './user-menu.tsx';

async function renderUserMenu() {
  const queryClient = createQueryClient();
  const router = createAppRouter(
    { queryClient },
    { history: createMemoryHistory({ initialEntries: ['/'] }) },
  );
  router.routesById['/_public/'].update({
    component: () => <UserMenu user={mockSession.user} />,
  });
  await router.load();

  render(
    <QueryClientProvider client={queryClient}>
      <I18nProvider i18n={createTestI18n({ auth: fr })}>
        <RouterProvider router={router} />
      </I18nProvider>
    </QueryClientProvider>,
  );
}

describe('UserMenu', () => {
  it('shows the user and offers to sign out', async () => {
    await renderUserMenu();

    const trigger = await screen.findByRole('button', { name: /Ada Lovelace/u });
    expect(trigger).toHaveTextContent('AL');
    expect(screen.queryByRole('button', { name: fr.signOut })).not.toBeInTheDocument();

    await userEvent.click(trigger);

    expect(screen.getByRole('button', { name: fr.signOut })).toBeInTheDocument();
  });
});
