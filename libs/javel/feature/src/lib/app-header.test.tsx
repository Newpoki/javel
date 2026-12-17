import { sessionQueryOptions, type Session } from '@javel/auth-data';
import { mockSession } from '@javel/auth-data/mocks';
import authFr from '@javel/auth-feature/i18n/fr.json';
import { createAppRouter, createMemoryHistory, RouterProvider } from '@javel/javel-router';
import { createQueryClient, QueryClientProvider } from '@javel/shared-data';
import { I18nProvider } from '@javel/shared-i18n';
import { createTestI18n } from '@javel/shared-i18n/testing';
import commonFr from '@javel/shared-ui/i18n/fr.json';
import { render, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

import fr from '../i18n/fr.json';
import { AppHeader } from './app-header.tsx';

async function renderHeader(session: Session | 'loading') {
  const queryClient = createQueryClient();
  if (session === 'loading') {
    queryClient.setQueryDefaults(sessionQueryOptions.queryKey, {
      queryFn: () => new Promise<never>(() => undefined),
    });
  } else {
    queryClient.setQueryData(sessionQueryOptions.queryKey, session);
  }
  const router = createAppRouter(
    { queryClient },
    { history: createMemoryHistory({ initialEntries: ['/'] }) },
  );
  router.routesById.__root__.update({ component: AppHeader });
  await router.load();

  render(
    <QueryClientProvider client={queryClient}>
      <I18nProvider i18n={createTestI18n({ javel: fr, auth: authFr, common: commonFr })}>
        <RouterProvider router={router} />
      </I18nProvider>
    </QueryClientProvider>,
  );
}

async function openMenu() {
  await userEvent.click(await screen.findByRole('button', { name: fr.nav.openMenu }));
  return screen.getByRole('dialog', { name: fr.nav.label });
}

/** The settings link sits in the menu, but apart from the pages' navigation. */
function expectSettingsBesideTheUser(menu: HTMLElement) {
  expect(within(menu).getByRole('link', { name: fr.nav.settings })).toHaveAttribute(
    'href',
    '/settings',
  );
  const pages = within(menu).getByRole('navigation', { name: fr.nav.label });
  expect(within(pages).queryByRole('link', { name: fr.nav.settings })).not.toBeInTheDocument();
}

describe('AppHeader', () => {
  it('offers to sign in when nobody is signed in', async () => {
    await renderHeader(null);

    const menu = await openMenu();

    expect(within(menu).getByRole('link', { name: fr.nav.login })).toHaveAttribute(
      'href',
      '/login',
    );
    expect(within(menu).queryByRole('link', { name: fr.nav.groceries })).not.toBeInTheDocument();
    expect(within(menu).queryByRole('button', { name: authFr.signOut })).not.toBeInTheDocument();
    expectSettingsBesideTheUser(menu);
  });

  it('links to the sub-applications and shows the user when signed in', async () => {
    await renderHeader(mockSession);

    const menu = await openMenu();

    expect(within(menu).getByRole('link', { name: fr.nav.groceries })).toHaveAttribute(
      'href',
      '/groceries',
    );
    expect(within(menu).getByRole('link', { name: fr.nav.swCoupon })).toHaveAttribute(
      'href',
      '/sw-coupon',
    );
    expect(within(menu).queryByRole('link', { name: fr.nav.login })).not.toBeInTheDocument();
    expectSettingsBesideTheUser(menu);
    expect(within(menu).getByText(mockSession.user.name)).toBeInTheDocument();
    expect(within(menu).getByRole('button', { name: authFr.signOut })).toBeInTheDocument();
  });

  it('closes the menu when following a link', async () => {
    await renderHeader(mockSession);

    const menu = await openMenu();
    await userEvent.click(within(menu).getByRole('link', { name: fr.nav.groceries }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: fr.nav.openMenu })).toBeInTheDocument();
  });

  it('shows the user menu in the bar for large screens', async () => {
    await renderHeader(mockSession);

    await userEvent.click(await screen.findByRole('button', { name: /Ada Lovelace/u }));
    const userMenu = screen.getByRole('dialog');

    expect(within(userMenu).getByRole('link', { name: fr.nav.settings })).toHaveAttribute(
      'href',
      '/settings',
    );
    expect(within(userMenu).getByRole('button', { name: authFr.signOut })).toBeInTheDocument();

    await userEvent.click(within(userMenu).getByRole('link', { name: fr.nav.settings }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('shows the settings link in the bar for large screens when signed out', async () => {
    await renderHeader(null);

    const bar = await screen.findByRole('banner');
    const pages = within(bar).getByRole('navigation', { name: fr.nav.label });

    expect(within(bar).getByRole('link', { name: fr.nav.settings })).toBeInTheDocument();
    expect(within(pages).queryByRole('link', { name: fr.nav.settings })).not.toBeInTheDocument();
  });

  it('shows placeholders, not the sign-in link, while the session loads', async () => {
    await renderHeader('loading');

    const bar = await screen.findByRole('banner');
    expect(bar.querySelectorAll('[data-slot="skeleton"]').length).toBeGreaterThan(0);
    expect(within(bar).queryByRole('link', { name: fr.nav.login })).not.toBeInTheDocument();

    const menu = await openMenu();
    expect(menu.querySelectorAll('[data-slot="skeleton"]').length).toBeGreaterThan(0);
    expect(within(menu).queryByRole('link', { name: fr.nav.login })).not.toBeInTheDocument();
  });
});
