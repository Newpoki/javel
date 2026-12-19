import authFr from '@javel/auth-feature/i18n/fr.json';
import { MockEventSource } from '@javel/shared-data/mocks';
import { createTidyMocks, mockUser } from '@javel/tidy-data/mocks';
import { act, screen, waitFor, within } from '@testing-library/react';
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

const own = testHouse();
const shared = testHouse({ shared: true });
/** A house of Grace, shared with the user. */
const received = testHouse({ role: 'guest', shared: true });

function mock(house = own) {
  const { handlers, tidy } = createTidyMocks({
    houses: [house],
    rooms: [testRoom({ tasks: [testTask({ lastDoneAt: daysAgo(9) })] })],
  });
  server.use(...handlers);
  return tidy;
}

const click = async (container: HTMLElement, name: string) => {
  await userEvent.click(within(container).getByRole('button', { name }));
};

async function open(name: string): Promise<HTMLElement> {
  await userEvent.click(await screen.findByRole('button', { name }));
  return screen.findByRole('dialog', { name });
}

describe('sharing a house', () => {
  it('shares it with the emails entered, then shows who uses it', async () => {
    const tidy = mock();
    renderTidyAt('/houses/home');
    const drawer = await open(fr.shareHouse.open);

    await userEvent.type(
      within(drawer).getByRole('textbox', { name: authFr.share.emailLabel }),
      'Grace@example.com{Enter}',
    );

    expect(await within(drawer).findByText('Grace Hopper')).toBeInTheDocument();
    expect(within(drawer).getByText(fr.shareHouse.owner)).toBeInTheDocument();
    expect(await tidy.listHouses(mockUser)).toMatchObject([{ shared: true }]);
  });

  it('keeps the email when the API fails', async () => {
    mock();
    server.use(
      http.post('/api/tidy/houses/home/shares', () => HttpResponse.json({}, { status: 500 })),
    );
    renderTidyAt('/houses/home');
    const drawer = await open(fr.shareHouse.open);
    const email = within(drawer).getByRole('textbox', { name: authFr.share.emailLabel });

    await userEvent.type(email, 'grace@example.com{Enter}');

    expect(
      await within(drawer).findByText(/pas pu être partagée avec grace@example.com/u),
    ).toBeInTheDocument();
    expect(email).toHaveValue('grace@example.com');
  });

  it('lets the owner remove somebody, from the options too', async () => {
    const tidy = mock(shared);
    renderTidyAt('/houses/home');
    const menu = await open(fr.house.menu);

    expect(within(menu).getByRole('button', { name: fr.house.edit })).toBeInTheDocument();
    await userEvent.click(
      await within(menu).findByRole('button', { name: 'Retirer Grace Hopper' }),
    );
    await click(await screen.findByRole('alertdialog'), authFr.members.removeConfirm);

    await waitFor(async () => {
      expect(await tidy.listHouses(mockUser)).toMatchObject([{ shared: false }]);
    });
  });
});

describe('a house shared with the user', () => {
  it('says so on its card, unlike their own', async () => {
    const { handlers } = createTidyMocks({
      houses: [received, testHouse({ id: 'cabin', name: 'Chalet', shared: true })],
    });
    server.use(...handlers);
    renderTidyAt('/houses');

    await screen.findByRole('link', { name: 'Chalet' });
    expect(screen.getAllByText(fr.houses.sharedWithYou)).toHaveLength(1);
  });

  it('can neither be changed nor shared', async () => {
    mock(received);
    renderTidyAt('/houses/home');
    const menu = await open(fr.house.menu);

    expect(await within(menu).findByText('Grace Hopper')).toBeInTheDocument();
    expect(within(menu).getByText(authFr.members.you)).toBeInTheDocument();
    for (const name of [fr.house.edit, fr.house.delete]) {
      expect(within(menu).queryByRole('button', { name })).toBeNull();
    }
    for (const name of [fr.shareHouse.open, fr.rooms.add]) {
      expect(screen.queryByRole('button', { name, hidden: true })).toBeNull();
    }
  });

  it('can be left once confirmed', async () => {
    const tidy = mock(received);
    const router = renderTidyAt('/houses/home');

    await click(await open(fr.house.menu), fr.leaveHouse.open);
    await click(await screen.findByRole('alertdialog'), fr.leaveHouse.confirm);

    expect(await screen.findByText(fr.leaveHouse.left)).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/houses');
    expect(await tidy.listHouses(mockUser)).toEqual([]);
    expect(screen.queryByRole('link', { name: received.name })).toBeNull();
  });

  it('only lets its tasks be done, now or at another date', async () => {
    const tidy = mock(received);
    renderTidyAt('/houses/home/rooms/kitchen-1');

    await userEvent.click(await screen.findByRole('button', { name: 'Nettoyer le four' }));
    const actions = await screen.findByRole('group');
    expect(
      within(actions)
        .getAllByRole('button')
        .map((button) => button.getAttribute('aria-label') ?? button.textContent),
    ).toEqual([fr.task.back, fr.task.done, fr.task.pickDate]);
    for (const name of [fr.room.menu, fr.room.addTasks]) {
      expect(screen.queryByRole('button', { name })).toBeNull();
    }

    await click(actions, fr.task.done);
    await waitFor(() => {
      expect(tidy.history).toMatchObject([{ doneBy: { name: 'Ada Lovelace' } }]);
    });
  });
});

describe('live updates', () => {
  const grace = { id: 'grace', email: 'grace@example.com' };

  it('connects only when a house is shared', async () => {
    mock();
    renderTidyAt('/houses');

    await screen.findByRole('link', { name: own.name });
    expect(MockEventSource.connections.size).toBe(0);
  });

  it.each(['/houses', '/houses/home', '/houses/home/rooms/kitchen-1'])(
    'shows what others clean (%s)',
    async (path) => {
      const tidy = mock(shared);
      renderTidyAt(path);
      const bar = await screen.findByRole('progressbar');
      expect(bar).toHaveAttribute('aria-valuetext', fr.cleanliness.dirty);
      expect([...MockEventSource.connections].map(({ url }) => url)).toEqual(['/api/tidy/events']);

      await tidy.completeTask(grace, 'oven', new Date());
      act(() => {
        MockEventSource.send({ houseId: 'home' });
      });

      await waitFor(() => {
        expect(screen.getByRole('progressbar')).toHaveAttribute(
          'aria-valuetext',
          fr.cleanliness.shiny,
        );
      });
    },
  );

  it('adds what others do to the history', async () => {
    const tidy = mock(received);
    renderTidyAt('/history');
    await screen.findByRole('heading', { name: fr.history.empty.title });
    await waitFor(() => {
      expect(MockEventSource.connections.size).toBe(1);
    });

    await tidy.completeTask(grace, 'oven', new Date());
    act(() => {
      MockEventSource.send({ houseId: 'home' });
    });

    expect(await screen.findByText('Grace')).toBeInTheDocument();
  });

  it('closes a house the user lost access to', async () => {
    const tidy = mock(received);
    renderTidyAt('/houses/home');
    await screen.findByRole('heading', { level: 1, name: received.name });

    await tidy.leaveHouse(mockUser, 'home');
    act(() => {
      MockEventSource.send({ houseId: 'home' });
    });

    expect(
      await screen.findByRole('heading', { name: fr.house.notFound.title }),
    ).toBeInTheDocument();
  });
});
