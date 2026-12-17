import { mockSession } from '@javel/auth-data/mocks';
import { createMemoryHistory } from '@javel/javel-router';
import { LOCALE_STORAGE_KEY } from '@javel/shared-i18n';
import { render, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';

import { createApp } from './create-app.tsx';

const server = setupServer(http.get('/api/auth/get-session', () => HttpResponse.json(null)));

beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
});
beforeEach(() => {
  localStorage.setItem(LOCALE_STORAGE_KEY, 'fr');
});
afterEach(() => {
  server.resetHandlers();
  localStorage.clear();
});
afterAll(() => {
  server.close();
});

async function renderAppAt(path: string) {
  render(await createApp({ history: createMemoryHistory({ initialEntries: [path] }) }));
}

function signIn() {
  server.use(http.get('/api/auth/get-session', () => HttpResponse.json(mockSession)));
}

describe('Javel application', () => {
  it('shows the home page to visitors', async () => {
    await renderAppAt('/');

    expect(await screen.findByRole('heading', { level: 1, name: 'Accueil' })).toBeInTheDocument();
  });

  it('sends visitors of a protected page to the login page', async () => {
    await renderAppAt('/dashboard');

    expect(await screen.findByRole('heading', { level: 1, name: 'Connexion' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Se connecter avec Google' })).toBeInTheDocument();
  });

  it.each([
    ['/dashboard', 'Tableau de bord'],
    ['/groceries', 'Courses'],
    ['/sw-coupon', 'Coupons SW'],
  ])('shows %s to signed-in users', async (path, title) => {
    signIn();

    await renderAppAt(path);

    expect(await screen.findByRole('heading', { level: 1, name: title })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Navigation principale' })).toBeInTheDocument();
  });

  it('sends signed-in users from the login page to the dashboard', async () => {
    signIn();

    await renderAppAt('/login');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Tableau de bord' }),
    ).toBeInTheDocument();
  });

  it('keeps the current page on screen until the next one is ready', async () => {
    await renderAppAt('/');
    const main = await screen.findByRole('main');
    await screen.findByRole('heading', { level: 1, name: 'Accueil' });
    let blank = false;
    // A suspended page is either removed or hidden with `display: none`.
    const observer = new MutationObserver(() => {
      blank ||= ![...main.children].some((page) => getComputedStyle(page).display !== 'none');
    });
    observer.observe(main, { childList: true, subtree: true, attributes: true });

    const nav = screen.getAllByRole('navigation', { name: 'Navigation principale' })[0];
    if (nav === undefined) {
      throw new Error('The main navigation is missing.');
    }
    await userEvent.click(within(nav).getByRole('link', { name: 'Paramètres' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Paramètres' }),
    ).toBeInTheDocument();
    observer.disconnect();
    expect(blank).toBe(false);
  });
});
