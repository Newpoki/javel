import { mockSession } from '@javel/auth-data/mocks';
import { createMemoryHistory } from '@javel/hub-router';
import { writePreference } from '@javel/shared-preferences';
import { clearPreferences } from '@javel/shared-preferences/testing';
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

describe('Hub application', () => {
  it('lists the applications to visitors, offering to sign in', async () => {
    await renderAppAt('/');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Mes applications' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Portfolio' })).toHaveAttribute(
      'href',
      'http://localhost:4202',
    );

    await userEvent.click(await screen.findByRole('link', { name: 'Se connecter' }));

    expect(
      await screen.findByRole('button', { name: 'Se connecter avec Google' }),
    ).toBeInTheDocument();
  });

  it('keeps users on the applications once signed out', async () => {
    signIn();
    server.use(http.post('/api/auth/sign-out', () => HttpResponse.json({ success: true })));
    await renderAppAt('/');

    await userEvent.click(await screen.findByRole('button', { name: /Ada Lovelace/u }));
    server.use(http.get('/api/auth/get-session', () => HttpResponse.json(null)));
    await userEvent.click(screen.getByRole('button', { name: 'Se déconnecter' }));

    expect(await screen.findByRole('link', { name: 'Se connecter' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Mes applications' })).toBeInTheDocument();
  });

  it('lists the applications to signed-in users', async () => {
    signIn();

    await renderAppAt('/');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Mes applications' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Courses' })).toHaveAttribute(
      'href',
      'http://localhost:4201',
    );
    expect(screen.getByRole('banner')).toHaveTextContent('Javel');
  });

  it('sends signed-in users from the login page to the applications', async () => {
    signIn();

    await renderAppAt('/login');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Mes applications' }),
    ).toBeInTheDocument();
  });

  it('tells when an address matches no page', async () => {
    signIn();

    await renderAppAt('/nowhere');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Page introuvable' }),
    ).toBeInTheDocument();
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
