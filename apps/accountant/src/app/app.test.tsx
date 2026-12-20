import { createAccountantMocks } from '@javel/accountant-data/mocks';
import { createMemoryHistory } from '@javel/accountant-router';
import { mockSession } from '@javel/auth-data/mocks';
import { writePreference } from '@javel/shared-preferences';
import { clearPreferences } from '@javel/shared-preferences/testing';
import { render, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';

import { createApp } from './create-app.tsx';

const server = setupServer(
  http.get('/api/auth/get-session', () => HttpResponse.json(null)),
  ...createAccountantMocks().handlers,
);

beforeAll(async () => {
  server.listen({ onUnhandledFrame: 'error' });
  // Pages load on demand; with its charts, this one may outlast the patience of a query.
  await import('@javel/accountant-feature');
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

function signIn() {
  server.use(http.get('/api/auth/get-session', () => HttpResponse.json(mockSession)));
}

describe('Accountant application', () => {
  it('sends visitors to the login page', async () => {
    await renderAppAt('/accounts');

    expect(await screen.findByRole('heading', { level: 1, name: 'Connexion' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Se connecter avec Google' })).toBeInTheDocument();
  });

  it('shows Accountant to signed-in users, with a link to the other applications', async () => {
    signIn();

    await renderAppAt('/');

    expect(await screen.findByRole('heading', { level: 1, name: 'Comptes' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Ada Lovelace/u }));
    expect(
      within(screen.getByRole('dialog')).getByRole('link', { name: 'Toutes les applications' }),
    ).toHaveAttribute('href', 'http://localhost:4200');
  });

  it('leads to the tags from the navigation', async () => {
    signIn();
    await renderAppAt('/accounts');

    await userEvent.click(await screen.findByRole('link', { name: 'Tags' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Tags' })).toBeInTheDocument();
  });

  it('sends signed-in users from the login page to Accountant', async () => {
    signIn();

    await renderAppAt('/login');

    expect(await screen.findByRole('heading', { level: 1, name: 'Comptes' })).toBeInTheDocument();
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
});
