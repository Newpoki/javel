import { createAccountantMocks, mockAccount } from '@javel/accountant-data/mocks';
import { LONG_PRESS_VIBRATION } from '@javel/shared-ui/lib/haptics';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';

import { renderAccountantAt } from '../testing.tsx';

const server = setupServer();
const vibrate = vi.fn<Navigator['vibrate']>(() => true);

beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
});
beforeEach(() => {
  Object.defineProperty(navigator, 'vibrate', { configurable: true, value: vibrate });
});
afterEach(() => {
  server.resetHandlers();
  vibrate.mockClear();
  Reflect.deleteProperty(navigator, 'vibrate');
});
afterAll(() => {
  server.close();
});

const PRESS = { isPrimary: true, button: 0, clientX: 50, clientY: 50 };
const SAVE = { name: 'Enregistrer' };
const ADD = { name: 'Ajouter un compte' };

const names = () => screen.getAllByRole('link').map(({ textContent }) => textContent);

const pause = (delay: number) =>
  new Promise((resolve) => {
    setTimeout(resolve, delay);
  });

async function renderAccounts() {
  const { handlers, accountant } = createAccountantMocks({
    accounts: [
      mockAccount({ id: 'current', name: 'Courant' }),
      mockAccount({ id: 'savings', name: 'Livret' }),
      mockAccount({ id: 'joint', name: 'Commun' }),
    ],
  });
  server.use(...handlers);
  const router = renderAccountantAt('/accounts');
  const link = await screen.findByRole('link', { name: 'Courant' });
  return { accountant, router, link };
}

/** Holds an account until they can be reordered, then lets it go. */
async function hold(link: HTMLElement) {
  fireEvent.pointerDown(link, PRESS);
  await screen.findByRole('button', SAVE);
  fireEvent.pointerUp(link, PRESS);
}

/** Moves the first account after the second with the keyboard. */
async function moveFirst(link: HTMLElement) {
  const item = link.closest('li');
  item?.focus();
  await userEvent.keyboard(' {ArrowRight} ');
  await waitFor(() => {
    expect(names()).toEqual(['Livret', 'Courant', 'Commun']);
  });
}

describe('ReorderableAccounts', () => {
  it('reorders the accounts once one was held, the button saving their order', async () => {
    const { accountant, router, link } = await renderAccounts();
    expect(screen.queryByRole('button', SAVE)).not.toBeInTheDocument();

    await hold(link);
    expect(vibrate).toHaveBeenCalledExactlyOnceWith(LONG_PRESS_VIBRATION);
    expect(screen.queryByRole('button', ADD)).not.toBeInTheDocument();
    // Letting the account go must not open it.
    await userEvent.click(link);
    expect(router.state.location.pathname).toBe('/accounts');

    await moveFirst(link);
    await userEvent.click(screen.getByRole('button', SAVE));

    expect(await screen.findByRole('button', ADD)).toBeInTheDocument();
    expect(names()).toEqual(['Livret', 'Courant', 'Commun']);
    expect(await accountant.listAccounts({ id: 'mock-user' }, '2026-12-20')).toMatchObject([
      { id: 'savings' },
      { id: 'current' },
      { id: 'joint' },
    ]);
  });

  it('saves the order with a tap anywhere but on an account', async () => {
    const { accountant, link } = await renderAccounts();
    await hold(link);
    await moveFirst(link);

    // An account dropped out of the list is not a tap.
    fireEvent.pointerDown(link, PRESS);
    fireEvent.pointerUp(document.body, PRESS);
    // Neither is scrolling.
    fireEvent.pointerDown(document.body, PRESS);
    fireEvent.pointerUp(document.body, { ...PRESS, clientY: 200 });
    await pause(100);
    expect(screen.getByRole('button', SAVE)).toBeEnabled();

    const title = screen.getByRole('heading', { name: 'Comptes' });
    fireEvent.pointerDown(title, PRESS);
    fireEvent.pointerUp(title, PRESS);

    expect(await screen.findByRole('button', ADD)).toBeInTheDocument();
    expect(await accountant.listAccounts({ id: 'mock-user' }, '2026-12-20')).toMatchObject([
      { id: 'savings' },
      { id: 'current' },
      { id: 'joint' },
    ]);
  });

  it('goes back to the previous order with Escape', async () => {
    const { link } = await renderAccounts();
    await hold(link);
    await moveFirst(link);

    await userEvent.keyboard('{Escape}');

    expect(await screen.findByRole('button', ADD)).toBeInTheDocument();
    expect(names()).toEqual(['Courant', 'Livret', 'Commun']);
  });

  it('keeps the order on screen when it could not be saved', async () => {
    const { link } = await renderAccounts();
    server.use(
      http.put('/api/accountant/account-order', () => new HttpResponse(null, { status: 500 })),
    );
    await hold(link);
    await moveFirst(link);

    await userEvent.click(screen.getByRole('button', SAVE));

    expect(
      await screen.findByText('L’ordre des comptes n’a pas pu être enregistré.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', SAVE)).toBeEnabled();
    expect(names()).toEqual(['Livret', 'Courant', 'Commun']);
  });

  it('takes a finger that slips for scrolling, and a short press for a tap', async () => {
    const { router, link } = await renderAccounts();

    fireEvent.pointerDown(link, PRESS);
    fireEvent.pointerMove(link, { ...PRESS, clientY: 80 });
    await pause(700);
    fireEvent.pointerUp(link, PRESS);
    expect(vibrate).not.toHaveBeenCalled();
    expect(screen.getByRole('button', ADD)).toBeInTheDocument();

    await userEvent.click(link);
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/accounts/current');
    });
  });
});
