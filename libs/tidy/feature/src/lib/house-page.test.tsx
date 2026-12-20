import { createTidyMocks, mockUser } from '@javel/tidy-data/mocks';
import { screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';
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

async function openDrawer(): Promise<HTMLElement> {
  await userEvent.click(await screen.findByRole('button', { name: 'Ajouter une pièce' }));
  return screen.findByRole('dialog', { name: 'Nouvelle pièce' });
}

async function chooseRoom(name: string): Promise<void> {
  await userEvent.click(await screen.findByRole('combobox', { name: 'Pièce' }));
  await userEvent.click(await screen.findByRole('option', { name }));
}

const taskName = () => screen.getByRole('textbox', { name: 'Nom de la tâche' });
/** At once: typing long names key by key made the test too slow for the CI. */
async function fillTaskName(name: string): Promise<void> {
  await userEvent.clear(taskName());
  await userEvent.paste(name);
}
const nameField = () => screen.getByRole('textbox', { name: 'Nom' });

describe('HousePage', () => {
  it('shows its skeleton while the rooms load', async () => {
    server.use(
      http.get('/api/tidy/rooms', async () => {
        await delay(1500);
        return HttpResponse.json([]);
      }),
      ...createTidyMocks().handlers,
    );
    renderTidyAt('/houses/home');

    await waitFor(() => {
      expect(document.querySelector('[aria-busy="true"]')).toBeInTheDocument();
    });
  });

  it('invites to add a first room', async () => {
    server.use(...createTidyMocks({ houses: [testHouse()] }).handlers);
    renderTidyAt('/houses/home');

    expect(
      await screen.findByRole('heading', { name: 'Aucune pièce pour l’instant' }),
    ).toBeInTheDocument();
  });

  it('shows how clean each room is, as the average of its tasks', async () => {
    server.use(
      ...createTidyMocks({
        houses: [testHouse()],
        rooms: [
          testRoom({ tasks: [testTask(), testTask({ id: 'floor', lastDoneAt: daysAgo(10) })] }),
          testRoom({ id: 'garage-1', name: { fr: 'Garage', en: 'Garage' } }),
          testRoom({ id: 'attic-1', houseId: 'cabin', name: { fr: 'Grenier', en: 'Attic' } }),
        ],
      }).handlers,
    );
    renderTidyAt('/houses/home');

    const bar = await screen.findByRole('progressbar', { name: 'Propreté de « Cuisine »' });
    expect(bar).toHaveAttribute('aria-valuetext', 'Encore correct');
    expect(screen.getByRole('heading', { level: 1, name: 'Appartement' })).toBeInTheDocument();
    expect(screen.queryByText('Grenier')).toBeNull();
    expect(screen.getByText('2 tâches')).toBeInTheDocument();
    expect(screen.getByText('Aucune tâche')).toBeInTheDocument();
    expect(screen.getAllByRole('progressbar')).toHaveLength(1);
  });

  it('names the new room after the one chosen, whatever was typed', async () => {
    server.use(...createTidyMocks({ houses: [testHouse()] }).handlers);
    renderTidyAt('/houses/home');
    await openDrawer();
    expect(screen.getByRole('button', { name: 'Suivant' })).toBeDisabled();

    await chooseRoom('Cuisine');
    expect(nameField()).toHaveValue('Cuisine');
    await userEvent.type(nameField(), ' du bas');
    await chooseRoom('Garage');
    expect(nameField()).toHaveValue('Garage');

    await chooseRoom('Personnalisée');
    expect(nameField()).toHaveValue('');
    expect(screen.getByRole('button', { name: 'Suivant' })).toBeDisabled();
  });

  it('creates the room, then adds the tasks chosen', async () => {
    const { handlers, tidy } = createTidyMocks({ houses: [testHouse()] });
    server.use(...handlers);
    renderTidyAt('/houses/home');
    await openDrawer();
    await chooseRoom('Cuisine');
    await userEvent.click(screen.getByRole('button', { name: 'Suivant' }));

    const drawer = await screen.findByRole('dialog', { name: 'Tâches de « Cuisine »' });
    expect(await tidy.listRooms(mockUser)).toHaveLength(1);
    expect(within(drawer).queryByRole('switch', { name: 'Laver la voiture' })).toBeNull();

    // Anywhere on the card, its label included.
    await userEvent.click(within(drawer).getByText('Nettoyer le four'));
    const every = within(drawer).getByRole('textbox', { name: 'Nombre' });
    expect(every).toHaveValue('1');
    await userEvent.clear(every);
    expect(within(drawer).getByRole('button', { name: 'Terminer' })).toBeDisabled();
    await userEvent.type(every, 'a3b');
    expect(every).toHaveValue('3');
    await userEvent.click(within(drawer).getByRole('combobox', { name: 'Unité' }));
    await userEvent.click(await screen.findByRole('option', { name: 'semaines' }));
    const difficulty = within(drawer).getByRole('slider', {
      name: 'Difficulté – Nettoyer le four',
    });
    expect(difficulty).toHaveAttribute('aria-valuetext', 'Difficile');
    difficulty.focus();
    await userEvent.keyboard('{ArrowLeft}');
    expect(difficulty).toHaveAttribute('aria-valuetext', 'Moyen');
    for (const name of ['Facile', 'Moyen', 'Difficile']) {
      expect(within(drawer).getByText(name)).toBeInTheDocument();
    }
    await userEvent.click(within(drawer).getByRole('button', { name: 'Terminer' }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
    expect(await screen.findByText('1 tâche')).toBeInTheDocument();
    const [room] = await tidy.listRooms(mockUser);
    expect(room?.tasks).toMatchObject([
      { presetId: 'clean-oven', frequency: { every: 3, unit: 'WEEK' }, difficulty: 'MEDIUM' },
    ]);
  });

  it('forgets the frequency typed for a task switched off', async () => {
    server.use(...createTidyMocks({ houses: [testHouse()] }).handlers);
    renderTidyAt('/houses/home');
    await openDrawer();
    await chooseRoom('Cuisine');
    await userEvent.click(screen.getByRole('button', { name: 'Suivant' }));

    const task = await screen.findByRole('switch', { name: 'Nettoyer le four' });
    await userEvent.click(task);
    await userEvent.type(screen.getByRole('textbox', { name: 'Nombre' }), '5');
    expect(screen.getByRole('textbox', { name: 'Nombre' })).toHaveValue('15');
    await userEvent.click(task);
    expect(screen.queryByRole('textbox', { name: 'Nombre' })).toBeNull();
    await userEvent.click(task);
    expect(screen.getByRole('textbox', { name: 'Nombre' })).toHaveValue('1');
  });

  it('adds tasks of their own, one after the other', async () => {
    const { handlers, tidy } = createTidyMocks({ houses: [testHouse()] });
    server.use(...handlers);
    renderTidyAt('/houses/home');
    await openDrawer();
    await chooseRoom('Cuisine');
    await userEvent.click(screen.getByRole('button', { name: 'Suivant' }));

    const custom = await screen.findByRole('switch', { name: 'Personnalisée' });
    expect(screen.getAllByRole('switch')[0]).toBe(custom);
    const finish = screen.getByRole('button', { name: 'Terminer' });

    await userEvent.click(custom);
    expect(screen.getByRole('button', { name: 'Ajouter' })).toBeDisabled();
    expect(finish).toBeDisabled();
    await fillTaskName(`Détartrer ${'a'.repeat(50)}`);
    expect(taskName()).toHaveValue(`Détartrer ${'a'.repeat(30)}`);
    await fillTaskName('Détartrer la cafetière');
    await userEvent.click(screen.getByRole('button', { name: 'Ajouter' }));

    // It joins the others, chosen, and the card is ready for another one.
    expect(screen.getByRole('switch', { name: 'Détartrer la cafetière' })).toBeChecked();
    expect(custom).not.toBeChecked();
    await userEvent.click(custom);
    expect(taskName()).toHaveValue('');
    await fillTaskName('Aiguiser les couteaux');
    await userEvent.keyboard('{Enter}');
    expect(screen.getByRole('switch', { name: 'Aiguiser les couteaux' })).toBeChecked();
    await userEvent.click(screen.getByRole('switch', { name: 'Aiguiser les couteaux' }));

    // Typed, but not added yet: finishing must not lose it.
    await userEvent.click(custom);
    await fillTaskName('Trier les épices');
    await userEvent.click(finish);

    expect(await screen.findByText('2 tâches')).toBeInTheDocument();
    const [room] = await tidy.listRooms(mockUser);
    expect(room?.tasks).toMatchObject([
      { presetId: null, name: { fr: 'Détartrer la cafetière', en: 'Détartrer la cafetière' } },
      { presetId: null, frequency: { every: 1, unit: 'WEEK' }, difficulty: 'MEDIUM' },
    ]);
  });

  it('lets the tasks for later', async () => {
    server.use(...createTidyMocks({ houses: [testHouse()] }).handlers);
    renderTidyAt('/houses/home');
    await openDrawer();
    await chooseRoom('Personnalisée');
    await userEvent.type(nameField(), 'Cave');
    await userEvent.click(screen.getByRole('button', { name: 'Suivant' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Terminer' }));

    expect(await screen.findByRole('link', { name: 'Cave' })).toBeInTheDocument();
    expect(screen.getByText('Aucune tâche')).toBeInTheDocument();
  });

  it('tells when the room could not be created', async () => {
    server.use(
      http.post('/api/tidy/rooms', () => new HttpResponse(null, { status: 500 })),
      ...createTidyMocks({ houses: [testHouse()] }).handlers,
    );
    renderTidyAt('/houses/home');
    await openDrawer();
    await chooseRoom('Cuisine');
    await userEvent.click(screen.getByRole('button', { name: 'Suivant' }));

    expect(
      await screen.findByText('La pièce n’a pas pu être créée. Réessayez.'),
    ).toBeInTheDocument();
    expect(nameField()).toHaveValue('Cuisine');
  });

  it('tells that a house does not exist', async () => {
    server.use(...createTidyMocks().handlers);
    renderTidyAt('/houses/unknown');

    expect(await screen.findByRole('heading', { name: 'Maison introuvable' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Retour aux maisons' })).toHaveAttribute(
      'href',
      '/houses',
    );
  });

  it('renames the house', async () => {
    const { handlers, tidy } = createTidyMocks({ houses: [testHouse()] });
    server.use(...handlers);
    renderTidyAt('/houses/home');
    await userEvent.click(await screen.findByRole('button', { name: 'Options de la maison' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Modifier' }));
    await screen.findByRole('dialog', { name: 'Modifier la maison' });

    await userEvent.clear(nameField());
    expect(screen.getByRole('button', { name: 'Enregistrer' })).toBeDisabled();
    await userEvent.type(nameField(), 'Chalet');
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Chalet' })).toBeInTheDocument();
    expect(await tidy.listHouses(mockUser)).toMatchObject([{ name: 'Chalet' }]);
  });

  it('changes the part of the image to show', async () => {
    const { handlers, tidy } = createTidyMocks({ houses: [testHouse({ imageId: 'photo' })] });
    server.use(...handlers);
    renderTidyAt('/houses/home');
    await userEvent.click(await screen.findByRole('button', { name: 'Options de la maison' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Modifier' }));
    await screen.findByRole('img', { name: 'Image entière' });
    moveFrameDown();
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));

    await waitFor(() => {
      expect(document.querySelector('header img')).toHaveStyle({ objectPosition: '50% 55%' });
    });
    expect(await tidy.listHouses(mockUser)).toMatchObject([
      { imageId: 'photo', imagePosition: { x: 50, y: 55 } },
    ]);
  });

  it('removes the image of the house', async () => {
    const { handlers, tidy } = createTidyMocks({ houses: [testHouse({ imageId: 'photo' })] });
    server.use(...handlers);
    renderTidyAt('/houses/home');
    await userEvent.click(await screen.findByRole('button', { name: 'Options de la maison' }));
    expect(document.querySelector('header img')).toHaveAttribute(
      'src',
      '/api/tidy/houses/home/images/photo',
    );
    await userEvent.click(await screen.findByRole('button', { name: 'Modifier' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Retirer l’image' }));
    // Nothing changes until saved.
    expect(await tidy.listHouses(mockUser)).toMatchObject([{ imageId: 'photo' }]);
    await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));

    await waitFor(() => {
      expect(document.querySelector('header img')).toBeNull();
    });
    expect(await tidy.listHouses(mockUser)).toMatchObject([{ name: 'Appartement', imageId: null }]);
  });

  it('deletes the house with its rooms once confirmed', async () => {
    const { handlers, tidy } = createTidyMocks({ houses: [testHouse()], rooms: [testRoom()] });
    server.use(...handlers);
    const router = renderTidyAt('/houses/home');
    await userEvent.click(await screen.findByRole('button', { name: 'Options de la maison' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Supprimer la maison' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Supprimer « Appartement » ?' });
    expect(await tidy.listHouses(mockUser)).toHaveLength(1);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Supprimer' }));

    expect(
      await screen.findByRole('heading', { name: 'Aucune maison pour l’instant' }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/houses');
    expect(await tidy.listRooms(mockUser)).toEqual([]);
  });
});
