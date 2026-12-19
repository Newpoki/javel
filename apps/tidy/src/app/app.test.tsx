import { mockAdminSession, mockSession } from '@javel/auth-data/mocks';
import { writePreference } from '@javel/shared-preferences';
import { clearPreferences } from '@javel/shared-preferences/testing';
import { createTidyMocks } from '@javel/tidy-data/mocks';
import { createMemoryHistory } from '@javel/tidy-router';
import { render, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';

import { createApp } from './create-app.tsx';

const server = setupServer(http.get('/api/auth/get-session', () => HttpResponse.json(null)));

beforeAll(async () => {
  server.listen({ onUnhandledFrame: 'error' });
  // Compiling the pages the first time may take longer than queries wait.
  await Promise.all([import('@javel/tidy-feature'), import('@javel/tidy-admin-feature')]);
});
beforeEach(() => {
  writePreference('locale', 'fr');
});
afterEach(() => {
  server.resetHandlers();
  clearPreferences();
});
afterAll(() => {
  server.close();
});

async function renderAppAt(path: string) {
  render(await createApp({ history: createMemoryHistory({ initialEntries: [path] }) }));
}

function signIn(session: typeof mockSession | typeof mockAdminSession = mockSession) {
  server.use(
    http.get('/api/auth/get-session', () => HttpResponse.json(session)),
    ...createTidyMocks().handlers,
  );
}

describe('Tidy application', () => {
  it('sends visitors to the login page', async () => {
    await renderAppAt('/');

    expect(await screen.findByRole('heading', { level: 1, name: 'Connexion' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Se connecter avec Google' })).toBeInTheDocument();
  });

  it('shows their houses to signed-in users, with a link to the other applications', async () => {
    signIn();

    await renderAppAt('/');

    expect(await screen.findByRole('heading', { level: 1, name: 'Maisons' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Ada Lovelace/u }));
    expect(
      within(screen.getByRole('dialog')).getByRole('link', { name: 'Toutes les applications' }),
    ).toHaveAttribute('href', 'http://localhost:4200');
  });

  it('sends signed-in users from the login page to Tidy', async () => {
    signIn();

    await renderAppAt('/login');

    expect(await screen.findByRole('heading', { level: 1, name: 'Maisons' })).toBeInTheDocument();
  });

  it('opens the settings to visitors', async () => {
    await renderAppAt('/login');
    await screen.findByRole('heading', { level: 1, name: 'Connexion' });

    await userEvent.click(
      within(screen.getByRole('banner')).getByRole('link', { name: 'Paramètres' }),
    );

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Paramètres' }),
    ).toBeInTheDocument();
  });

  it('keeps the catalogue for the administrator', async () => {
    signIn();

    await renderAppAt('/admin');

    expect(await screen.findByRole('heading', { name: 'Accès refusé' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Administration' })).toBeNull();
  });

  it('opens the catalogue to the administrator', async () => {
    signIn(mockAdminSession);

    await renderAppAt('/admin');

    expect(await screen.findByRole('heading', { level: 1, name: 'Catalogue' })).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Cuisine' })).toBeInTheDocument();
  });
});
