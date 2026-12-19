import { createTidyMocks } from '@javel/tidy-data/mocks';
import { screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';

import { daysAgo, renderTidyAt, testHouse, testRoom, testTask } from '../testing.tsx';

const server = setupServer();

beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
});
afterEach(() => {
  vi.restoreAllMocks();
  server.resetHandlers();
});
afterAll(() => {
  server.close();
});

const due = (id: string) => testTask({ id, lastDoneAt: daysAgo(10) });

async function typeNewHouse(name: string): Promise<void> {
  await userEvent.click(await screen.findByRole('button', { name: 'Ajouter une maison' }));
  await screen.findByRole('dialog', { name: 'Nouvelle maison' });
  expect(screen.getByRole('button', { name: 'Créer' })).toBeDisabled();
  await userEvent.type(screen.getByRole('textbox', { name: 'Nom' }), name);
}

describe('HousesPage', () => {
  it('offers to install the application on an iPhone', async () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.1 Mobile/15E148 Safari/604.1',
    );
    server.use(...createTidyMocks().handlers);
    renderTidyAt('/houses');

    expect(await screen.findByRole('dialog', { name: 'Installez Tidy' })).toBeInTheDocument();
  });

  it('shows how clean each house is, as the average of all its tasks', async () => {
    server.use(
      ...createTidyMocks({
        houses: [testHouse(), testHouse({ id: 'cabin', name: 'Chalet' })],
        rooms: [
          testRoom({ tasks: [testTask()] }),
          // Weighs three times as much as the kitchen: 25 % left, not 50 %.
          testRoom({ id: 'garage-1', tasks: [due('a'), due('b'), due('c')] }),
        ],
      }).handlers,
    );
    renderTidyAt('/houses');

    const bar = await screen.findByRole('progressbar', { name: 'Propreté de « Appartement »' });
    expect(Math.round(Number(bar.getAttribute('aria-valuenow')))).toBe(25);
    expect(screen.getByText('4 tâches')).toBeInTheDocument();
    expect(screen.getByText('Aucune tâche')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Chalet' })).toHaveAttribute('href', '/houses/cabin');
  });

  it('adds a house to the list', async () => {
    const { handlers, tidy } = createTidyMocks();
    server.use(...handlers);
    const router = renderTidyAt('/houses');
    await typeNewHouse(' Chalet ');
    await userEvent.click(screen.getByRole('button', { name: 'Créer' }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
    expect(await screen.findByRole('link', { name: 'Chalet' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/houses');
    expect(await tidy.listHouses('mock-user')).toMatchObject([{ name: 'Chalet' }]);
  });

  it('tells when the house could not be created', async () => {
    server.use(
      http.post('/api/tidy/houses', () => new HttpResponse(null, { status: 500 })),
      ...createTidyMocks().handlers,
    );
    renderTidyAt('/houses');
    await typeNewHouse('Chalet');
    await userEvent.click(screen.getByRole('button', { name: 'Créer' }));

    expect(
      await screen.findByText('La maison n’a pas pu être créée. Réessayez.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Nom' })).toHaveValue('Chalet');
  });
});
