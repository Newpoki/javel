import { mockSession } from '@javel/auth-data/mocks';
import { createGroceryMocks } from '@javel/groceries-data/mocks';
import { createMemoryHistory } from '@javel/groceries-router';
import { writePreference } from '@javel/shared-preferences';
import { clearPreferences } from '@javel/shared-preferences/testing';
import { render, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';

import { createApp } from './create-app.tsx';

const server = setupServer(
  http.get('/api/auth/get-session', () => HttpResponse.json(null)),
  ...createGroceryMocks().handlers,
);

beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
});
beforeEach(() => {
  writePreference('locale', 'fr');
});
afterEach(() => {
  vi.restoreAllMocks();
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

describe('Groceries application', () => {
  it('sends visitors to the login page', async () => {
    await renderAppAt('/new');

    expect(await screen.findByRole('heading', { level: 1, name: 'Connexion' })).toBeInTheDocument();
  });

  it('sends signed-in users from the login page where they were heading', async () => {
    signIn();

    await renderAppAt('/login?redirect=%2Fnew');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Nouvelle liste' }),
    ).toBeInTheDocument();
  });

  it('shows the lists to signed-in users, with a link to the other applications', async () => {
    signIn();

    await renderAppAt('/');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Listes de courses' }),
    ).toBeInTheDocument();
    expect(within(screen.getByRole('banner')).getByText('Courses')).toBeInTheDocument();
  });

  it('offers to try again when a page cannot load its data', async () => {
    signIn();
    // The router reports the failed loader on the console; that report is expected here.
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    let serverIsDown = true;
    server.use(
      http.get('/api/grocery-lists', () =>
        serverIsDown ? HttpResponse.json({}, { status: 500 }) : undefined,
      ),
    );

    await renderAppAt('/');

    // The query retries once, about a second later, before giving up.
    const error = await screen.findByRole('alert', {}, { timeout: 3000 });
    expect(
      within(error).getByRole('heading', { level: 1, name: 'Impossible d’afficher la page' }),
    ).toBeInTheDocument();

    serverIsDown = false;
    await userEvent.click(within(error).getByRole('button', { name: 'Réessayer' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Listes de courses' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 2, name: 'Aucune liste pour l’instant' }),
    ).toBeInTheDocument();
  });
});
