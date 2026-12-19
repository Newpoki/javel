import { createTidyMocks } from '@javel/tidy-data/mocks';
import type { HistoryEntry } from '@javel/tidy-utils';
import { screen } from '@testing-library/react';
import { setupServer } from 'msw/node';

import { daysAgo, renderTidyAt } from '../testing.tsx';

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
  roomId: 'kitchen-1',
  roomName: { fr: 'Cuisine', en: 'Kitchen' },
  house: { id: 'home', name: 'Appartement' },
  doneAt: daysAgo(0),
  doneBy: { id: 'mock-user', name: 'Ada Lovelace', image: null },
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
