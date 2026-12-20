import { throwConfetti } from '@javel/shared-ui/lib/confetti';
import { CELEBRATION_VIBRATION } from '@javel/shared-ui/lib/haptics';
import { createTidyMocks, mockUser } from '@javel/tidy-data/mocks';
import { screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';

import { daysAgo, renderTidyAt, testHouse, testRoom, testTask } from '../testing.tsx';

const server = setupServer();

beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
});
afterEach(() => {
  vi.mocked(throwConfetti).mockClear();
  Reflect.deleteProperty(navigator, 'vibrate');
  server.resetHandlers();
});
afterAll(() => {
  server.close();
});

const garage = testRoom({
  id: 'garage-1',
  roomTypeId: 'garage',
  name: { fr: 'Garage', en: 'Garage' },
});

/** A kitchen whose oven was cleaned 9 days ago, out of 10, and an empty garage. */
function mockHome() {
  const mocks = createTidyMocks({
    houses: [testHouse(), testHouse({ id: 'cabin', name: 'Chalet' })],
    rooms: [
      testRoom({ tasks: [testTask({ lastDoneAt: daysAgo(9) })] }),
      garage,
      testRoom({ id: 'attic-1', houseId: 'cabin', name: { fr: 'Grenier', en: 'Attic' } }),
    ],
  });
  server.use(...mocks.handlers);
  return mocks.tidy;
}

/** Whether the coin of the task is jumping, its card being in view. */
const isCoinJumping = async () => {
  const card = await screen.findByRole('button', { name: 'Nettoyer le four' });
  return card.closest('[data-slot="card"]')?.querySelector('.animate-coin-jump') !== null;
};

const actions = () => screen.findByRole('group', { name: 'Actions pour « Nettoyer le four »' });

async function openActions(): Promise<HTMLElement> {
  await userEvent.click(await screen.findByRole('button', { name: 'Nettoyer le four' }));
  return actions();
}

async function openEditor(): Promise<HTMLElement> {
  await userEvent.click(
    within(await openActions()).getByRole('button', { name: 'Modifier la tâche' }),
  );
  return screen.findByRole('dialog', { name: 'Modifier la tâche' });
}

describe('RoomPage', () => {
  it('shows when each task was done, how often to do it, and its state', async () => {
    mockHome();
    renderTidyAt('/houses/home/rooms/kitchen-1');

    expect(
      await screen.findByRole('progressbar', { name: 'État de « Nettoyer le four »' }),
    ).toHaveAttribute('aria-valuetext', 'Au travail !');
    expect(screen.getByText(/^Dernier nettoyage : \S+ \d+ \S+/u)).toBeInTheDocument();
    expect(screen.getByText('Tous les 10 jours')).toBeInTheDocument();
    expect(screen.getByText('Difficile')).toHaveTextContent('Difficile+33 points');
  });

  it.each([
    ['does not exist', '/houses/home/rooms/unknown'],
    ['is in another house', '/houses/cabin/rooms/kitchen-1'],
  ])('tells that a room %s', async (_reason, path) => {
    mockHome();
    renderTidyAt(path);

    expect(await screen.findByRole('heading', { name: 'Pièce introuvable' })).toBeInTheDocument();
  });

  it('opens the actions of a task at their own address, and goes back', async () => {
    mockHome();
    const router = renderTidyAt('/houses/home/rooms/kitchen-1');
    const group = await openActions();

    expect(router.state.location.pathname).toBe('/houses/home/rooms/kitchen-1/tasks/oven');
    expect(screen.queryByRole('button', { name: 'Nettoyer le four' })).toBeNull();

    await userEvent.click(within(group).getByRole('button', { name: 'Revenir à la tâche' }));
    expect(await screen.findByRole('button', { name: 'Nettoyer le four' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/houses/home/rooms/kitchen-1');
  });

  it('marks a task as done now', async () => {
    const tidy = mockHome();
    const router = renderTidyAt('/houses/home/rooms/kitchen-1/tasks/oven');
    await userEvent.click(within(await actions()).getByRole('button', { name: 'Fait' }));

    expect(await screen.findByRole('progressbar')).toHaveAttribute('aria-valuetext', 'Ça brille !');
    expect(router.state.location.pathname).toBe('/houses/home/rooms/kitchen-1');
    await waitFor(() => {
      expect(tidy.history).toHaveLength(1);
    });
  });

  it('celebrates a task done, with confetti and a vibration', async () => {
    const tidy = mockHome();
    const vibrate = vi.fn<Navigator['vibrate']>(() => true);
    Object.defineProperty(navigator, 'vibrate', { configurable: true, value: vibrate });
    renderTidyAt('/houses/home/rooms/kitchen-1');
    const group = await openActions();
    expect(throwConfetti).not.toHaveBeenCalled();

    // What a finger taps: the label of a native switch, which iPhones vibrate for.
    const nativeSwitch = within(group).getByRole('checkbox', { hidden: true });
    expect(nativeSwitch).toHaveAttribute('switch');
    await userEvent.click(nativeSwitch.closest('label') ?? group);

    expect(throwConfetti).toHaveBeenCalledOnce();
    expect(vibrate).toHaveBeenCalledExactlyOnceWith(CELEBRATION_VIBRATION);
    expect(await isCoinJumping()).toBe(true);
    expect(screen.getByText('Points de nouveau dans 5 jours')).toBeInTheDocument();
    // Only once: not when coming back from its actions.
    await userEvent.click(
      within(await openActions()).getByRole('button', { name: 'Revenir à la tâche' }),
    );
    expect(await isCoinJumping()).toBe(false);
    await waitFor(() => {
      expect(tidy.history).toHaveLength(1);
    });
  });

  it.each([
    { day: 'Aujourd’hui', every: 10, last: 1, celebrated: true, when: 'done today' },
    { day: 'Avant-hier', every: 10, last: 9, celebrated: true, when: 'turning green' },
    { day: 'Avant-hier', every: 3, last: 9, celebrated: false, when: 'not turning green' },
    { day: 'Avant-hier', every: 10, last: 0, celebrated: false, when: 'already green' },
  ])('celebrates a date only when it should: $when', async ({ day, every, last, celebrated }) => {
    const { handlers, tidy } = createTidyMocks({
      rooms: [
        testRoom({
          tasks: [testTask({ frequency: { every, unit: 'DAY' }, lastDoneAt: daysAgo(last) })],
        }),
      ],
    });
    server.use(...handlers);
    renderTidyAt('/houses/home/rooms/kitchen-1');
    await userEvent.click(
      within(await openActions()).getByRole('button', { name: 'Choisir la date du nettoyage' }),
    );
    await userEvent.click(await screen.findByRole('button', { name: new RegExp(`^${day}`, 'u') }));
    await userEvent.click(screen.getByRole('button', { name: 'Valider' }));

    await waitFor(() => {
      expect(tidy.history).toHaveLength(1);
    });
    expect(throwConfetti).toHaveBeenCalledTimes(celebrated ? 1 : 0);
    expect(await isCoinJumping()).toBe(celebrated);
  });

  it('celebrates a task done again too early without its coin', async () => {
    const { handlers, tidy } = createTidyMocks({
      rooms: [testRoom({ tasks: [testTask({ pointsFrom: daysAgo(-1.5) })] })],
    });
    server.use(...handlers);
    renderTidyAt('/houses/home/rooms/kitchen-1');
    expect(await screen.findByText('Points de nouveau dans 2 jours')).toBeInTheDocument();
    await userEvent.click(within(await openActions()).getByRole('button', { name: 'Fait' }));

    expect(await isCoinJumping()).toBe(false);
    expect(throwConfetti).toHaveBeenCalledOnce();
    await waitFor(() => {
      expect(tidy.history).toMatchObject([{ points: 0 }]);
    });
  });

  it('gives its state back to a task that could not be marked as done', async () => {
    const { handlers } = createTidyMocks({
      rooms: [testRoom({ tasks: [testTask({ lastDoneAt: daysAgo(9) })] })],
    });
    server.use(
      http.post('/api/tidy/tasks/:id/completions', () => new HttpResponse(null, { status: 500 })),
      ...handlers,
    );
    renderTidyAt('/houses/home/rooms/kitchen-1');
    await userEvent.click(within(await openActions()).getByRole('button', { name: 'Fait' }));

    expect(
      await screen.findByText('Le nettoyage n’a pas pu être enregistré. Réessayez.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuetext', 'Au travail !');
  });

  it('tells which day a task was done', async () => {
    const tidy = mockHome();
    renderTidyAt('/houses/home/rooms/kitchen-1');
    await userEvent.click(
      within(await openActions()).getByRole('button', { name: 'Choisir la date du nettoyage' }),
    );
    const drawer = await screen.findByRole('dialog', {
      name: 'Quand avez-vous fait « Nettoyer le four » ?',
    });
    expect(within(drawer).getByRole('button', { name: /^Aujourd’hui/u })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await userEvent.click(within(drawer).getByRole('button', { name: /^Avant-hier/u }));
    await userEvent.click(within(drawer).getByRole('button', { name: 'Valider' }));

    await waitFor(() => {
      expect(tidy.history).toHaveLength(1);
    });
    const expected = new Date();
    expected.setDate(expected.getDate() - 2);
    expect(new Date(tidy.history[0]?.doneAt ?? '').toDateString()).toBe(expected.toDateString());
    expect(await screen.findByRole('progressbar')).toHaveAttribute('aria-valuetext', 'Ça brille !');
  });

  it('picks any other past day in the calendar', async () => {
    const tidy = mockHome();
    renderTidyAt('/houses/home/rooms/kitchen-1');
    await userEvent.click(
      within(await openActions()).getByRole('button', { name: 'Choisir la date du nettoyage' }),
    );
    await userEvent.click(await screen.findByLabelText('Autre date'));
    const calendar = await screen.findByRole('grid');
    const year = new Date().getFullYear() - 1;
    const [, yearSelect] = within(
      calendar.closest('[role="dialog"]') ?? document.body,
    ).getAllByRole('combobox');
    await userEvent.selectOptions(yearSelect ?? calendar, String(year));
    const [first] = within(screen.getByRole('grid')).getAllByText('15');
    await userEvent.click(first ?? calendar);
    await userEvent.click(await screen.findByRole('button', { name: 'Valider' }));

    await waitFor(() => {
      expect(new Date(tidy.history[0]?.doneAt ?? '').getFullYear()).toBe(year);
    });
    expect(new Date(tidy.history[0]?.doneAt ?? '').getDate()).toBe(15);
  });

  it('edits a task and moves it to another room', async () => {
    const tidy = mockHome();
    renderTidyAt('/houses/home/rooms/kitchen-1');
    const drawer = await openEditor();
    const name = within(drawer).getByRole('textbox', { name: 'Nom' });
    await userEvent.clear(name);
    expect(within(drawer).getByRole('button', { name: 'Enregistrer' })).toBeDisabled();
    await userEvent.type(name, 'Four à pain');
    const every = within(drawer).getByRole('textbox', { name: 'Nombre' });
    await userEvent.clear(every);
    await userEvent.type(every, '4');
    within(drawer).getByRole('slider', { name: 'Difficulté' }).focus();
    await userEvent.keyboard('{Home}');
    await userEvent.click(within(drawer).getByRole('combobox', { name: 'Pièce' }));
    const garageOption = await screen.findByRole('option', { name: 'Garage' });
    // The rooms of the other houses are left out.
    expect(screen.queryByRole('option', { name: 'Grenier' })).toBeNull();
    await userEvent.click(garageOption);
    await userEvent.click(within(drawer).getByRole('button', { name: 'Enregistrer' }));

    expect(
      await screen.findByRole('heading', { name: 'Aucune tâche dans cette pièce' }),
    ).toBeInTheDocument();
    const rooms = await tidy.listRooms(mockUser);
    expect(rooms[1]?.tasks).toMatchObject([
      {
        id: 'oven',
        name: { fr: 'Four à pain' },
        frequency: { every: 4, unit: 'DAY' },
        difficulty: 'EASY',
      },
    ]);
  });

  it('deletes a task once confirmed', async () => {
    const tidy = mockHome();
    renderTidyAt('/houses/home/rooms/kitchen-1');
    const drawer = await openEditor();
    await userEvent.click(within(drawer).getByRole('button', { name: 'Supprimer la tâche' }));
    const confirmation = await screen.findByRole('alertdialog');
    await userEvent.click(within(confirmation).getByRole('button', { name: 'Supprimer' }));

    expect(
      await screen.findByRole('heading', { name: 'Aucune tâche dans cette pièce' }),
    ).toBeInTheDocument();
    await waitFor(async () => {
      const [kitchen] = await tidy.listRooms(mockUser);
      expect(kitchen?.tasks).toEqual([]);
    });
  });

  it('offers the tasks the room does not have yet', async () => {
    mockHome();
    renderTidyAt('/houses/home/rooms/kitchen-1');
    await userEvent.click(await screen.findByRole('button', { name: 'Ajouter des tâches' }));

    await userEvent.click(await screen.findByRole('switch', { name: 'Passer l’aspirateur' }));
    expect(screen.queryByRole('switch', { name: 'Nettoyer le four' })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Terminer' }));

    expect(await screen.findByRole('button', { name: 'Passer l’aspirateur' })).toBeInTheDocument();
  });

  it('renames the room', async () => {
    mockHome();
    renderTidyAt('/houses/home/rooms/kitchen-1');
    await userEvent.click(await screen.findByRole('button', { name: 'Options de la pièce' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Renommer' }));
    const drawer = await screen.findByRole('dialog', { name: 'Renommer la pièce' });
    await userEvent.type(within(drawer).getByRole('textbox', { name: 'Nom' }), ' du haut');
    await userEvent.click(within(drawer).getByRole('button', { name: 'Enregistrer' }));

    expect(await screen.findByRole('heading', { name: 'Cuisine du haut' })).toBeInTheDocument();
  });

  it('deletes the room once confirmed', async () => {
    const tidy = mockHome();
    const router = renderTidyAt('/houses/home/rooms/kitchen-1');
    await userEvent.click(await screen.findByRole('button', { name: 'Options de la pièce' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Supprimer la pièce' }));
    const confirmation = await screen.findByRole('alertdialog');
    await userEvent.click(within(confirmation).getByRole('button', { name: 'Supprimer' }));

    await waitFor(() => {
      expect(screen.queryByRole('link', { name: 'Cuisine' })).toBeNull();
      expect(screen.getByRole('link', { name: 'Garage' })).toBeInTheDocument();
    });
    expect(router.state.location.pathname).toBe('/houses/home');
    expect(await tidy.listRooms(mockUser)).toHaveLength(2);
  });
});
