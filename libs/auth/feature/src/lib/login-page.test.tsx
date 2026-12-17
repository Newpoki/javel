import { createQueryClient, QueryClientProvider } from '@javel/shared-data';
import { renderWithI18n } from '@javel/shared-i18n/testing';
import { screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';

import fr from '../i18n/fr.json';
import { LoginPage } from './login-page.tsx';

const server = setupServer();

beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
});
afterEach(() => {
  server.resetHandlers();
  vi.unstubAllGlobals();
});
afterAll(() => {
  server.close();
});

function renderLoginPage() {
  renderWithI18n(
    <QueryClientProvider client={createQueryClient()}>
      <LoginPage />
    </QueryClientProvider>,
    { resources: { auth: fr } },
  );
}

describe('LoginPage', () => {
  it('sends the user to Google when they choose to sign in', async () => {
    const assign = vi.fn();
    vi.stubGlobal('location', {
      origin: window.location.origin,
      href: window.location.href,
      assign,
    });
    server.use(
      http.post('/api/auth/sign-in/social', () =>
        HttpResponse.json({ url: 'https://accounts.google.com/o/oauth2', redirect: true }),
      ),
    );
    renderLoginPage();

    await userEvent.click(screen.getByRole('button', { name: fr.login.google }));

    await vi.waitFor(() => {
      expect(assign).toHaveBeenCalledWith('https://accounts.google.com/o/oauth2');
    });
    expect(screen.getByRole('button', { name: fr.login.redirecting })).toBeDisabled();
  });

  it('asks Google to bring the user back to the page they wanted', async () => {
    vi.stubGlobal('location', {
      origin: window.location.origin,
      href: window.location.href,
      search: '?redirect=%2Flists%2F1',
      assign: vi.fn(),
    });
    let callbackURL: unknown;
    server.use(
      http.post('/api/auth/sign-in/social', async ({ request }) => {
        const body = await request.json();
        callbackURL =
          typeof body === 'object' && body !== null ? Reflect.get(body, 'callbackURL') : undefined;
        return HttpResponse.json({ url: 'https://accounts.google.com/o/oauth2', redirect: true });
      }),
    );
    renderLoginPage();

    await userEvent.click(screen.getByRole('button', { name: fr.login.google }));

    await vi.waitFor(() => {
      expect(callbackURL).toBe(`${window.location.origin}/lists/1`);
    });
  });

  it('tells the user when signing in fails', async () => {
    server.use(
      http.post('/api/auth/sign-in/social', () => new HttpResponse(null, { status: 500 })),
    );
    renderLoginPage();

    await userEvent.click(screen.getByRole('button', { name: fr.login.google }));

    expect(await screen.findByRole('alert')).toHaveTextContent(fr.login.error);
  });
});
