import { mockSession } from '@javel/auth-data/mocks';
import { createAppRouter, createMemoryHistory, RouterProvider } from '@javel/javel-router';
import { createQueryClient, QueryClientProvider } from '@javel/shared-data';
import { I18nProvider } from '@javel/shared-i18n';
import { createTestI18n } from '@javel/shared-i18n/testing';
import { PopoverClose } from '@javel/shared-ui/components/popover';
import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import type { ReactNode } from 'react';

import fr from '../i18n/fr.json';
import { UserMenu } from './user-menu.tsx';

async function renderUserMenu(children?: ReactNode) {
  const queryClient = createQueryClient();
  const router = createAppRouter(
    { queryClient },
    { history: createMemoryHistory({ initialEntries: ['/'] }) },
  );
  router.routesById['/_public/'].update({
    component: () => <UserMenu user={mockSession.user}>{children}</UserMenu>,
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

  it('shows the given links and closes when one is followed', async () => {
    await renderUserMenu(
      <PopoverClose asChild>
        {/* oxlint-disable-next-line i18next/no-literal-string -- test-only label. */}
        <a href="#settings">Settings</a>
      </PopoverClose>,
    );

    await userEvent.click(await screen.findByRole('button', { name: /Ada Lovelace/u }));
    await userEvent.click(screen.getByRole('link', { name: 'Settings' }));

    expect(screen.queryByRole('button', { name: fr.signOut })).not.toBeInTheDocument();
  });
});
