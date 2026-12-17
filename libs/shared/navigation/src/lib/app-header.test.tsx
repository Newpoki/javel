import { sessionQueryOptions, type Session } from '@javel/auth-data';
import { mockAdminSession, mockSession } from '@javel/auth-data/mocks';
import authFr from '@javel/auth-feature/i18n/fr.json';
import { createQueryClient, QueryClientProvider } from '@javel/shared-data';
import { I18nProvider } from '@javel/shared-i18n';
import { createTestI18n } from '@javel/shared-i18n/testing';
import { RouterProvider } from '@javel/shared-router';
import { createTestRouter } from '@javel/shared-router/testing';
import commonFr from '@javel/shared-ui/i18n/fr.json';
import { render, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

import fr from '../i18n/fr.json';
import { AppHeader } from './app-header.tsx';
import type { NavigationConfig } from './navigation-config.ts';

const listsItem = { to: '/lists', label: 'Lists' };

const toEnglish = (path: string) => (path === '/' ? '/en' : `/en${path}`);
const useEnglishPaths = () => toEnglish;

const useAdminItems = (session: Session) =>
  session?.user.isAdmin === true ? [{ to: '/admin', label: 'Admin' }] : [];

async function renderHeader(
  session: Session | 'loading',
  config: NavigationConfig = { app: 'groceries', useItems: () => [listsItem] },
) {
  const queryClient = createQueryClient();
  if (session === 'loading') {
    queryClient.setQueryDefaults(sessionQueryOptions.queryKey, {
      queryFn: () => new Promise<never>(() => undefined),
    });
  } else {
    queryClient.setQueryData(sessionQueryOptions.queryKey, session);
  }
  const router = createTestRouter({
    context: { queryClient },
    root: () => <AppHeader {...config} />,
    pages: ['/', '/login', '/settings', '/lists', '/admin', '/en', '/en/login', '/en/settings'],
  });
  await router.load();

  render(
    <QueryClientProvider client={queryClient}>
      <I18nProvider i18n={createTestI18n({ navigation: fr, auth: authFr, common: commonFr })}>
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
  it('shows the name of the application', async () => {
    await renderHeader(mockSession);

    expect(await screen.findByRole('link', { name: fr.apps.groceries.name })).toHaveAttribute(
      'href',
      '/',
    );
  });

  it('offers to sign in when nobody is signed in', async () => {
    await renderHeader(null);

    const menu = await openMenu();

    expect(within(menu).getByRole('link', { name: fr.nav.login })).toHaveAttribute(
      'href',
      '/login',
    );
    expect(within(menu).queryByRole('button', { name: authFr.signOut })).not.toBeInTheDocument();
    expect(within(menu).queryByRole('link', { name: fr.nav.allApps })).not.toBeInTheDocument();
    expectSettingsBesideTheUser(menu);
  });

  it('does not offer to sign in on public applications that do not want it', async () => {
    await renderHeader(null, { app: 'portfolio', showSignIn: false, useItems: () => [listsItem] });

    const menu = await openMenu();

    expect(within(menu).getByRole('link', { name: 'Lists' })).toBeInTheDocument();
    expect(within(menu).queryByRole('link', { name: fr.nav.login })).not.toBeInTheDocument();
  });

  it('links to the pages of the application, the hub and the user when signed in', async () => {
    await renderHeader(mockSession);

    const menu = await openMenu();

    expect(within(menu).getByRole('link', { name: 'Lists' })).toHaveAttribute('href', '/lists');
    expect(within(menu).queryByRole('link', { name: fr.nav.login })).not.toBeInTheDocument();
    expect(within(menu).getByRole('link', { name: fr.nav.allApps })).toHaveAttribute(
      'href',
      'http://localhost:4200',
    );
    expectSettingsBesideTheUser(menu);
    expect(within(menu).getByText(mockSession.user.name)).toBeInTheDocument();
    expect(within(menu).getByRole('button', { name: authFr.signOut })).toBeInTheDocument();
  });

  it('lets the application localize the paths it links to', async () => {
    await renderHeader(null, { app: 'portfolio', useLocalizePath: useEnglishPaths });

    expect(await screen.findByRole('link', { name: fr.apps.portfolio.name })).toHaveAttribute(
      'href',
      '/en',
    );
    const menu = await openMenu();
    expect(within(menu).getByRole('link', { name: fr.nav.login })).toHaveAttribute(
      'href',
      '/en/login',
    );
    expect(within(menu).getByRole('link', { name: fr.nav.settings })).toHaveAttribute(
      'href',
      '/en/settings',
    );
  });

  it('lets the application add links depending on the session', async () => {
    await renderHeader(mockAdminSession, { app: 'portfolio', useItems: useAdminItems });

    expect(within(await openMenu()).getByRole('link', { name: 'Admin' })).toBeInTheDocument();
  });

  it('closes the menu when following a link', async () => {
    await renderHeader(mockSession);

    const menu = await openMenu();
    await userEvent.click(within(menu).getByRole('link', { name: 'Lists' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: fr.nav.openMenu })).toBeInTheDocument();
  });

  it('shows the user menu in the bar for large screens', async () => {
    await renderHeader(mockSession);

    await userEvent.click(await screen.findByRole('button', { name: /Ada Lovelace/u }));
    const userMenu = screen.getByRole('dialog');

    expect(within(userMenu).getByRole('link', { name: fr.nav.allApps })).toBeInTheDocument();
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

  it('shows the links, but placeholders instead of the user or sign-in, while the session loads', async () => {
    await renderHeader('loading');

    const bar = await screen.findByRole('banner');
    expect(within(bar).getByRole('link', { name: 'Lists' })).toBeInTheDocument();
    expect(bar.querySelectorAll('[data-slot="skeleton"]').length).toBeGreaterThan(0);
    expect(within(bar).queryByRole('link', { name: fr.nav.login })).not.toBeInTheDocument();

    const menu = await openMenu();
    expect(menu.querySelectorAll('[data-slot="skeleton"]').length).toBeGreaterThan(0);
    expect(within(menu).queryByRole('link', { name: fr.nav.login })).not.toBeInTheDocument();
  });
});
