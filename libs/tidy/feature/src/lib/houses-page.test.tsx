import commonFr from '@javel/shared-ui/i18n/fr.json';
import { shrinkImage } from '@javel/shared-ui/lib/shrink-image';
import { createTidyMocks, mockUser } from '@javel/tidy-data/mocks';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';

import {
  daysAgo,
  moveFrameDown,
  renderTidyAt,
  testHouse,
  testRoom,
  testTask,
} from '../testing.tsx';

const server = setupServer();

beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
});
afterEach(() => {
  server.resetHandlers();
});
afterAll(() => {
  server.close();
});

const photo = new File(['pixels'], 'house.jpg', { type: 'image/jpeg' });
const due = (id: string) => testTask({ id, lastDoneAt: daysAgo(10) });

const PRESS = { isPrimary: true, button: 0, clientX: 50, clientY: 50 };
const SAVE = { name: commonFr.reordering.save };

async function typeNewHouse(name: string): Promise<void> {
  await userEvent.click(await screen.findByRole('button', { name: 'Ajouter une maison' }));
  await screen.findByRole('dialog', { name: 'Nouvelle maison' });
  expect(screen.getByRole('button', { name: 'Créer' })).toBeDisabled();
  await userEvent.type(screen.getByRole('textbox', { name: 'Nom' }), name);
}

describe('HousesPage', () => {
  it('offers to install the application on an iPhone', async () => {
    const userAgent = vi
      .spyOn(navigator, 'userAgent', 'get')
      .mockReturnValue(
        'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.1 Mobile/15E148 Safari/604.1',
      );
    server.use(...createTidyMocks().handlers);
    renderTidyAt('/houses');

    expect(await screen.findByRole('dialog', { name: 'Installez Tidy' })).toBeInTheDocument();
    userAgent.mockRestore();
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

  it('reorders the houses once one was held', async () => {
    const { handlers, tidy } = createTidyMocks({
      houses: [testHouse(), testHouse({ id: 'cabin', name: 'Chalet' })],
    });
    server.use(...handlers);
    const router = renderTidyAt('/houses');
    const link = await screen.findByRole('link', { name: 'Appartement' });

    fireEvent.pointerDown(link, PRESS);
    const save = await screen.findByRole('button', SAVE);
    fireEvent.pointerUp(link, PRESS);
    expect(screen.queryByRole('button', { name: 'Ajouter une maison' })).not.toBeInTheDocument();
    await userEvent.click(link);
    expect(router.state.location.pathname).toBe('/houses');

    link.closest('li')?.focus();
    await userEvent.keyboard(' {ArrowRight} ');
    await userEvent.click(save);

    expect(await screen.findByRole('button', { name: 'Ajouter une maison' })).toBeInTheDocument();
    const names = screen.getAllByRole('link').map(({ textContent }) => textContent);
    expect(names).toEqual(['Chalet', 'Appartement']);
    expect(await tidy.listHouses(mockUser)).toMatchObject([{ id: 'cabin' }, { id: 'home' }]);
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
    expect(await tidy.listHouses(mockUser)).toMatchObject([{ name: 'Chalet' }]);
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

  it('shows the image of the houses having one', async () => {
    server.use(
      ...createTidyMocks({
        houses: [
          testHouse({ imageId: 'photo', imagePosition: { x: 50, y: 20 } }),
          testHouse({ id: 'cabin', name: 'Chalet' }),
        ],
      }).handlers,
    );
    renderTidyAt('/houses');
    await screen.findByRole('link', { name: 'Chalet' });

    const images = [...document.querySelectorAll('main img')];
    expect(images.map((image) => image.getAttribute('src'))).toEqual([
      '/api/tidy/houses/home/images/photo',
    ]);
    expect(images[0]).toHaveStyle({ objectPosition: '50% 20%' });
    // The others get an illustration of the same shape.
    expect(screen.getAllByTestId('house-illustration')).toHaveLength(1);
  });

  it('sends the image chosen for a new house', async () => {
    const { handlers, tidy } = createTidyMocks();
    server.use(...handlers);
    renderTidyAt('/houses');
    await typeNewHouse('Chalet');
    await userEvent.upload(screen.getByLabelText('Image (facultatif)'), photo);
    expect(await screen.findByRole('img', { name: 'Image entière' })).toHaveAttribute(
      'src',
      'blob:chosen',
    );
    moveFrameDown();
    await userEvent.click(screen.getByRole('button', { name: 'Créer' }));

    await waitFor(async () => {
      expect(await tidy.listHouses(mockUser)).toMatchObject([
        { name: 'Chalet', imageId: 'image-1', imagePosition: { x: 50, y: 55 } },
      ]);
    });
  });

  it('tells when an image cannot be read', async () => {
    vi.mocked(shrinkImage).mockRejectedValueOnce(new Error('Not an image'));
    server.use(...createTidyMocks().handlers);
    renderTidyAt('/houses');
    await typeNewHouse('Chalet');
    await userEvent.upload(screen.getByLabelText('Image (facultatif)'), photo);

    expect(await screen.findByRole('alert')).toHaveTextContent('Cette image n’a pas pu être lue.');
    expect(screen.getByRole('button', { name: 'Créer' })).toBeEnabled();
  });

  it('keeps the house when only its image fails', async () => {
    const { handlers, tidy } = createTidyMocks();
    server.use(
      http.put('/api/tidy/houses/:id/image', () => new HttpResponse(null, { status: 500 })),
      ...handlers,
    );
    renderTidyAt('/houses');
    await typeNewHouse('Chalet');
    await userEvent.upload(screen.getByLabelText('Image (facultatif)'), photo);
    await screen.findByRole('img', { name: 'Image entière' });
    await userEvent.click(screen.getByRole('button', { name: 'Créer' }));

    expect(
      await screen.findByText(/^La maison est enregistrée, mais pas son image/u),
    ).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: 'Chalet' })).toBeInTheDocument();
    expect(await tidy.listHouses(mockUser)).toHaveLength(1);
  });
});
