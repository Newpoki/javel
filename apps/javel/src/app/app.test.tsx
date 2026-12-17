import { mockSession } from '@javel/auth-data/mocks';
import { createMemoryHistory } from '@javel/javel-router';
import { LOCALE_STORAGE_KEY } from '@javel/shared-i18n';
import { render, screen } from '@testing-library/react';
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
});
