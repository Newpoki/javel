import { createTidyMocks, mockUser } from '@javel/tidy-data/mocks';
import type { HistoryEntry } from '@javel/tidy-utils';
import { screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';

import fr from '../i18n/fr.json';
import { daysAgo, renderTidyAt, testHouse, testRoom, testTask } from '../testing.tsx';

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

const entry = (id: string, overrides: Partial<HistoryEntry> = {}): HistoryEntry => ({
  id,
  taskName: { fr: 'Nettoyer le four', en: 'Clean oven' },
  difficulty: 'HARD',
  points: 3,
  roomId: 'kitchen-1',
  roomName: { fr: 'Cuisine', en: 'Kitchen' },
  house: { id: 'home', name: 'Appartement' },
  doneAt: daysAgo(0),
  doneBy: { id: 'mock-user', name: 'Ada Lovelace', image: null },
  canDelete: true,
  ...overrides,
});

const inRoom = (id: string, house: HistoryEntry['house']) =>
  entry(id, { roomId: id, roomName: { fr: id, en: id }, house });

/** What is written next to the name of a room, this name included. */
const titleOf = async (room: string) =>
  (await screen.findByRole('heading', { level: 3, name: room })).parentElement?.textContent;

describe('HistoryPage', () => {
  it('tells when nothing was done yet', async () => {
    server.use(...createTidyMocks().handlers);
    renderTidyAt('/history');

    expect(await screen.findByRole('heading', { name: 'Rien pour l’instant' })).toBeInTheDocument();
  });

  it('lists what was done, the latest day first, room by room', async () => {
    const doneAt = daysAgo(0);
    server.use(
      ...createTidyMocks({
        history: [
          entry('old', {
            doneAt: daysAgo(3),
            roomId: null,
            roomName: { fr: 'Garage', en: 'Garage' },
            doneBy: null,
          }),
          entry('first', { doneAt }),
          entry('again', { doneAt }),
          entry('easier', { doneAt, difficulty: 'EASY', points: 0 }),
        ],
      }).handlers,
    );
    renderTidyAt('/history');

    const rooms = await screen.findAllByRole('heading', { level: 3 });
    expect(rooms.map((room) => room.textContent)).toEqual(['Cuisine', 'Garage']);
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(2);
    expect(screen.getByText('Ada')).toBeInTheDocument();
    expect(screen.getByText('Compte supprimé')).toBeInTheDocument();
    expect(screen.getByText('× 2')).toBeInTheDocument();
    expect(screen.getAllByText('Difficile')).toHaveLength(2);
    // Earned all together, or none.
    expect(screen.getAllByText('Difficile')[0]).toHaveTextContent('Difficile+66 points');
    expect(screen.getByText('Facile')).toHaveTextContent(/^Facile0 point$/u);
  });

  it('names the house of each room, telling when it was deleted', async () => {
    server.use(
      ...createTidyMocks({
        history: [
          inRoom('Cuisine', { id: 'home', name: 'Appartement' }),
          inRoom('Grenier', { id: null, name: 'Chalet' }),
          inRoom('Cave', null),
        ],
      }).handlers,
    );
    renderTidyAt('/history');

    expect(await titleOf('Cuisine')).toBe('CuisineAppartement');
    expect(await titleOf('Grenier')).toBe('GrenierChaletSupprimée');
    expect(await titleOf('Cave')).toBe('Cave');
  });
});

const TRASH = 'Supprimer « Nettoyer le four » de l’historique';
const now = new Date();
/** Today, at a given minute after midnight. */
const today = (minute: number) =>
  new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, minute).toISOString();

/** The oven was cleaned at these times, the latest one being its state. */
async function open(times: string[], house = testHouse()) {
  const [lastDoneAt = daysAgo(0)] = times;
  const { handlers, tidy } = createTidyMocks({
    houses: [house],
    rooms: [testRoom({ tasks: [testTask({ lastDoneAt })] })],
    history: times.map((doneAt, index) =>
      Object.assign(entry(`entry-${String(index)}`, { doneAt }), { taskId: 'oven' }),
    ),
  });
  server.use(...handlers);
  renderTidyAt('/history');
  await screen.findAllByRole('heading', { level: 3, name: 'Cuisine' });
  return tidy;
}

const ask = async () => {
  await userEvent.click(await screen.findByRole('button', { name: TRASH }));
  return screen.findByRole('alertdialog', { name: fr.history.delete.title });
};
const confirm = async (dialog: HTMLElement) => {
  const button = within(dialog).getByRole('button', { name: 'Supprimer' });
  await waitFor(() => {
    expect(button).toBeEnabled();
  });
  await userEvent.click(button);
};

describe('deleting from the history', () => {
  it('tells since when the task will not have been done, then puts it back', async () => {
    const before = new Date(2020, 11, 4, 12).toISOString();
    const tidy = await open([today(5), before]);
    const [button] = screen.getAllByRole('button', { name: TRASH });
    if (button === undefined) {
      throw new Error('The entry cannot be deleted.');
    }

    await userEvent.click(button);
    const dialog = await screen.findByRole('alertdialog');
    expect(
      await within(dialog).findByText(
        /« Nettoyer le four » \(Cuisine\).* non faite depuis le vendredi 4 décembre 2020\./u,
      ),
    ).toBeInTheDocument();
    await confirm(dialog);

    await waitFor(() => {
      expect(screen.queryByRole('alertdialog')).toBeNull();
      expect(screen.getAllByRole('button', { name: TRASH })).toHaveLength(1);
    });
    const [kitchen] = await tidy.listRooms(mockUser);
    expect(kitchen?.tasks[0]?.lastDoneAt).toBe(before);
  });

  it('takes the last time off a task done twice in a day, telling at what time', async () => {
    const tidy = await open([today(7), today(5)]);
    expect(screen.getByText('× 2')).toBeInTheDocument();

    const dialog = await ask();
    expect(await within(dialog).findByText(/ à 00:05\./u)).toBeInTheDocument();
    await confirm(dialog);

    await waitFor(() => {
      expect(screen.queryByText('× 2')).toBeNull();
    });
    expect(tidy.history.map(({ id }) => id)).toEqual(['entry-1']);
  });

  it('cannot be confirmed without knowing what it does', async () => {
    await open([today(5)]);
    server.use(
      http.get('/api/tidy/history/:id/deletion', () => HttpResponse.json({}, { status: 404 })),
    );

    const dialog = await ask();

    expect(
      await within(dialog).findByText(fr.history.delete.unknown, {}, { timeout: 4000 }),
    ).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Supprimer' })).toBeDisabled();
  });

  it('is not offered in the houses of others', async () => {
    await open([today(5)], testHouse({ role: 'guest', shared: true }));

    expect(screen.queryByRole('button', { name: TRASH })).toBeNull();
  });
});
