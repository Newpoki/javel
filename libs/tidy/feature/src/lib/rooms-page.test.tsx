import { createTidyMocks } from '@javel/tidy-data/mocks';
import { screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';

import { daysAgo, renderTidyAt, testRoom, testTask } from '../testing.tsx';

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

async function openDrawer(): Promise<HTMLElement> {
  await userEvent.click(await screen.findByRole('button', { name: 'Ajouter une pièce' }));
  return screen.findByRole('dialog', { name: 'Nouvelle pièce' });
}

async function chooseRoom(name: string): Promise<void> {
  await userEvent.click(await screen.findByRole('combobox', { name: 'Pièce' }));
  await userEvent.click(await screen.findByRole('option', { name }));
}

const taskName = () => screen.getByRole('textbox', { name: 'Nom de la tâche' });
const nameField = () => screen.getByRole('textbox', { name: 'Nom' });

describe('RoomsPage', () => {
  it('shows its skeleton while the rooms load', async () => {
    server.use(
      http.get('/api/tidy/rooms', async () => {
        await delay(1500);
        return HttpResponse.json([]);
      }),
    );
    renderTidyAt('/rooms');

    await waitFor(() => {
      expect(document.querySelector('[aria-busy="true"]')).toBeInTheDocument();
    });
  });

  it('invites to add a first room', async () => {
    server.use(...createTidyMocks().handlers);
    renderTidyAt('/rooms');

    expect(
      await screen.findByRole('heading', { name: 'Aucune pièce pour l’instant' }),
    ).toBeInTheDocument();
  });

  it('offers to install the application on an iPhone', async () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.1 Mobile/15E148 Safari/604.1',
    );
    server.use(...createTidyMocks().handlers);
    renderTidyAt('/rooms');

    expect(await screen.findByRole('dialog', { name: 'Installez Tidy' })).toBeInTheDocument();
  });

  it('shows how clean each room is, as the average of its tasks', async () => {
    server.use(
      ...createTidyMocks({
        rooms: [
          testRoom({ tasks: [testTask(), testTask({ id: 'floor', lastDoneAt: daysAgo(10) })] }),
          testRoom({ id: 'garage-1', name: { fr: 'Garage', en: 'Garage' } }),
        ],
      }).handlers,
    );
    renderTidyAt('/rooms');

    const bar = await screen.findByRole('progressbar', { name: 'Propreté de « Cuisine »' });
    expect(bar).toHaveAttribute('aria-valuetext', 'Encore correct');
    expect(screen.getByText('2 tâches')).toBeInTheDocument();
    expect(screen.getByText('Aucune tâche')).toBeInTheDocument();
    expect(screen.getAllByRole('progressbar')).toHaveLength(1);
  });

  it('names the new room after the one chosen, whatever was typed', async () => {
    server.use(...createTidyMocks().handlers);
    renderTidyAt('/rooms');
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
    const { handlers, tidy } = createTidyMocks();
    server.use(...handlers);
    renderTidyAt('/rooms');
    await openDrawer();
    await chooseRoom('Cuisine');
    await userEvent.click(screen.getByRole('button', { name: 'Suivant' }));

    const drawer = await screen.findByRole('dialog', { name: 'Tâches de « Cuisine »' });
    expect(await tidy.listRooms('mock-user')).toHaveLength(1);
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
    await userEvent.click(within(drawer).getByRole('button', { name: 'Terminer' }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
    expect(await screen.findByText('1 tâche')).toBeInTheDocument();
    const [room] = await tidy.listRooms('mock-user');
    expect(room?.tasks).toMatchObject([
      { presetId: 'clean-oven', frequency: { every: 3, unit: 'WEEK' } },
    ]);
  });

  it('forgets the frequency typed for a task switched off', async () => {
    server.use(...createTidyMocks().handlers);
    renderTidyAt('/rooms');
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
    const { handlers, tidy } = createTidyMocks();
    server.use(...handlers);
    renderTidyAt('/rooms');
    await openDrawer();
    await chooseRoom('Cuisine');
    await userEvent.click(screen.getByRole('button', { name: 'Suivant' }));

    const custom = await screen.findByRole('switch', { name: 'Personnalisée' });
    expect(screen.getAllByRole('switch')[0]).toBe(custom);
    const finish = screen.getByRole('button', { name: 'Terminer' });

    await userEvent.click(custom);
    expect(screen.getByRole('button', { name: 'Ajouter' })).toBeDisabled();
    expect(finish).toBeDisabled();
    await userEvent.type(taskName(), `Détartrer ${'a'.repeat(50)}`);
    expect(taskName()).toHaveValue(`Détartrer ${'a'.repeat(30)}`);
    await userEvent.clear(taskName());
    await userEvent.type(taskName(), 'Détartrer la cafetière');
    await userEvent.click(screen.getByRole('button', { name: 'Ajouter' }));

    // It joins the others, chosen, and the card is ready for another one.
    expect(screen.getByRole('switch', { name: 'Détartrer la cafetière' })).toBeChecked();
    expect(custom).not.toBeChecked();
    await userEvent.click(custom);
    expect(taskName()).toHaveValue('');
    await userEvent.type(taskName(), 'Aiguiser les couteaux{Enter}');
    expect(screen.getByRole('switch', { name: 'Aiguiser les couteaux' })).toBeChecked();
    await userEvent.click(screen.getByRole('switch', { name: 'Aiguiser les couteaux' }));

    // Typed, but not added yet: finishing must not lose it.
    await userEvent.click(custom);
    await userEvent.type(taskName(), 'Trier les épices');
    await userEvent.click(finish);

    expect(await screen.findByText('2 tâches')).toBeInTheDocument();
    const [room] = await tidy.listRooms('mock-user');
    expect(room?.tasks).toMatchObject([
      { presetId: null, name: { fr: 'Détartrer la cafetière', en: 'Détartrer la cafetière' } },
      { presetId: null, frequency: { every: 1, unit: 'WEEK' } },
    ]);
  });

  it('lets the tasks for later', async () => {
    server.use(...createTidyMocks().handlers);
    renderTidyAt('/rooms');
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
      ...createTidyMocks().handlers,
    );
    renderTidyAt('/rooms');
    await openDrawer();
    await chooseRoom('Cuisine');
    await userEvent.click(screen.getByRole('button', { name: 'Suivant' }));

    expect(
      await screen.findByText('La pièce n’a pas pu être créée. Réessayez.'),
    ).toBeInTheDocument();
    expect(nameField()).toHaveValue('Cuisine');
  });
});
