import authFr from '@javel/auth-feature/i18n/fr.json';
import {
  createGroceryMocks,
  mockGroceryList,
  mockGroceryProduct,
  mockPerson,
} from '@javel/groceries-data/mocks';
import type { GroceryListDetail, GroceryPerson } from '@javel/groceries-utils';
import { MockEventSource } from '@javel/shared-data/mocks';
import { toast } from '@javel/shared-ui/components/sonner';
import { act, screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';

import fr from '../i18n/fr.json';
import { productLabels, renderGroceriesAt } from '../testing.tsx';

const server = setupServer();

beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
});
afterEach(() => {
  toast.dismiss();
  server.resetHandlers();
});
afterAll(() => {
  server.close();
});

const grace: GroceryPerson = { id: 'grace', name: 'Grace Hopper', image: null };
const graceMember = { id: 'share-grace', email: 'grace@example.com', person: grace };
const pending = { id: 'share-new', email: 'new@example.com', person: null };
const milk = mockGroceryProduct({ addedBy: grace });

/** A list of Ada, the user, shared with Grace and somebody yet to sign in. */
const ownList = mockGroceryList({
  shared: true,
  members: [graceMember, pending],
  products: [milk, mockGroceryProduct({ id: 'eggs', label: 'Eggs' })],
});
/** A list of Grace, shared with Ada. */
const receivedList = mockGroceryList({
  role: 'guest',
  shared: true,
  owner: grace,
  members: [{ id: 'share-ada', email: null, person: mockPerson }],
  products: [milk],
});

async function open(path: string, list: GroceryListDetail) {
  const mocks = createGroceryMocks({
    lists: [list],
    accounts: { 'grace@example.com': grace },
  });
  server.use(...mocks.handlers);
  const { router } = await renderGroceriesAt(path);
  await screen.findAllByText(list.name);
  return { mocks, router };
}

const click = (container: HTMLElement, name: string) =>
  userEvent.click(within(container).getByRole('button', { name }));

async function openMenu(name: string = fr.menu.open) {
  await userEvent.click(screen.getByRole('button', { name }));
  return screen.findByRole('dialog', { name });
}

/** Opens the sharing drawer of the list on screen or, from the lists, from the menu of one. */
async function openSharing(menuName?: string) {
  if (menuName === undefined) {
    await userEvent.click(screen.getByRole('button', { name: fr.share.open }));
  } else {
    await click(await openMenu(menuName), fr.lists.menu.share);
  }
  const drawer = await screen.findByRole('dialog', { name: fr.share.title });
  return { drawer, email: within(drawer).getByRole('textbox', { name: authFr.share.emailLabel }) };
}

describe('sharing a list', () => {
  it('shares with each email at once, added with the button or Enter', async () => {
    const { mocks } = await open('/list-1', mockGroceryList());
    const { drawer, email } = await openSharing();
    const saved = () => mocks.lists[0]?.members.map((member) => member.email);

    await userEvent.type(email, ' Grace@Example.com');
    await click(drawer, authFr.share.add);
    expect(await within(drawer).findByText('Grace Hopper')).toBeInTheDocument();
    expect(saved()).toEqual(['grace@example.com']);

    // Without waiting for the first one to be saved.
    await userEvent.type(email, 'new@example.com{Enter}alan@example.com{Enter}');
    expect(email).toHaveValue('');
    expect(await within(drawer).findByText('new@example.com')).toBeInTheDocument();
    expect(await within(drawer).findByText('alan@example.com')).toBeInTheDocument();
    expect(within(drawer).getAllByText(authFr.members.pending)).toHaveLength(2);
    expect(saved()).toEqual(['grace@example.com', 'new@example.com', 'alan@example.com']);
  });

  it('removes somebody from the same drawer', async () => {
    const { mocks } = await open('/list-1', ownList);
    const { drawer } = await openSharing();

    await click(drawer, 'Retirer Grace Hopper');
    await click(await screen.findByRole('alertdialog'), authFr.members.removeConfirm);

    await waitFor(() => {
      expect(within(drawer).queryByText('Grace Hopper')).not.toBeInTheDocument();
    });
    expect(mocks.lists[0]?.members).toEqual([pending]);
  });

  it('refuses invalid emails, the user’s own and those already there', async () => {
    const { mocks } = await open('/list-1', ownList);
    const { drawer, email } = await openSharing();
    const refusals = {
      nope: authFr.share.errors.invalid,
      'ADA@example.com': authFr.share.errors.own,
      'grace@example.com': authFr.share.errors.taken,
    };

    for (const [typed, message] of Object.entries(refusals)) {
      await userEvent.clear(email);
      await userEvent.type(email, `${typed}{Enter}`);
      expect(within(drawer).getByText(message)).toBeInTheDocument();
    }

    expect(mocks.lists[0]?.members).toHaveLength(2);
  });

  it('keeps the email when the API fails', async () => {
    await open('/list-1', mockGroceryList());
    server.use(
      http.post('/api/grocery-lists/list-1/shares', () => HttpResponse.json({}, { status: 500 })),
    );
    const { drawer, email } = await openSharing();

    await userEvent.type(email, 'grace@example.com{Enter}');

    expect(
      await within(drawer).findByText(/pas pu être partagée avec grace@example.com/u),
    ).toBeInTheDocument();
    expect(email).toHaveValue('grace@example.com');
  });

  it('shares and shows the people from the lists too', async () => {
    const { mocks } = await open('/', ownList);
    const menuName = 'Options de « Weekend »';

    const { drawer, email } = await openSharing(menuName);
    await userEvent.type(email, 'alan@example.com{Enter}');
    await within(drawer).findByText('alan@example.com');
    expect(mocks.lists[0]?.members).toHaveLength(3);
    await userEvent.keyboard('{Escape}');
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    const menu = await openMenu(menuName);
    expect(await within(menu).findByText('alan@example.com')).toBeInTheDocument();
    await click(menu, 'Retirer Grace Hopper');
    await click(await screen.findByRole('alertdialog'), authFr.members.removeConfirm);
    await waitFor(() => {
      expect(within(menu).queryByText('Grace Hopper')).not.toBeInTheDocument();
    });
    expect(mocks.lists[0]?.members).toHaveLength(2);
  });
});

describe('a list shared by the user', () => {
  it('shows its people, whom the owner can remove', async () => {
    const { mocks } = await open('/list-1', ownList);
    const menu = await openMenu();

    expect(within(menu).getByText('Ada Lovelace')).toBeInTheDocument();
    expect(within(menu).getByText(fr.members.owner)).toBeInTheDocument();
    expect(within(menu).getByText('grace@example.com')).toBeInTheDocument();
    expect(within(menu).getByText(authFr.members.pending)).toBeInTheDocument();

    await click(menu, 'Retirer Grace Hopper');
    await click(await screen.findByRole('alertdialog'), authFr.members.removeConfirm);
    await waitFor(() => {
      expect(within(menu).queryByText('Grace Hopper')).not.toBeInTheDocument();
    });
    expect(mocks.lists[0]?.members).toEqual([pending]);
  });

  it('shows nobody when it is not shared', async () => {
    await open('/list-1', mockGroceryList());

    expect(within(await openMenu()).queryByText(authFr.members.title)).not.toBeInTheDocument();
  });

  it('tells who added a product, only when shared', async () => {
    await open('/list-1', ownList);

    await userEvent.click(screen.getByRole('button', { name: 'Modifier Milk' }));
    const drawer = await screen.findByRole('dialog', { name: fr.product.title });

    expect(within(drawer).getByText('Grace Hopper')).toBeInTheDocument();
    expect(within(drawer).getByRole('button', { name: fr.product.save })).toBeInTheDocument();
  });

  it('does not tell who added a product of a list kept to oneself', async () => {
    await open('/list-1', mockGroceryList({ products: [mockGroceryProduct()] }));

    await userEvent.click(screen.getByRole('button', { name: 'Modifier Milk' }));
    const drawer = await screen.findByRole('dialog', { name: fr.product.title });

    expect(within(drawer).queryByText(fr.product.addedBy)).not.toBeInTheDocument();
  });
});

describe('a list shared with the user', () => {
  it('says so in the lists, instead of its options', async () => {
    await open('/', receivedList);

    expect(screen.getByText(fr.lists.sharedWithYou)).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Options de « Weekend »' }),
    ).not.toBeInTheDocument();
  });

  it('only shows its products', async () => {
    await open('/list-1', receivedList);

    await userEvent.click(screen.getByRole('button', { name: 'Voir Milk' }));
    const drawer = await screen.findByRole('dialog', { name: fr.product.readTitle });

    for (const field of within(drawer).getAllByRole('textbox')) {
      expect(field).toHaveAttribute('readonly');
    }
    for (const name of [fr.product.save, fr.product.delete]) {
      expect(within(drawer).queryByRole('button', { name })).not.toBeInTheDocument();
    }
    await click(drawer, fr.product.close);
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });

  it('can be left, but neither renamed, shared nor deleted', async () => {
    const { mocks, router } = await open('/list-1', receivedList);
    expect(screen.queryByRole('button', { name: fr.share.open })).not.toBeInTheDocument();
    const menu = await openMenu();

    for (const name of [fr.menu.rename, fr.menu.delete]) {
      expect(within(menu).queryByRole('button', { name })).not.toBeInTheDocument();
    }
    expect(within(menu).getByRole('button', { name: fr.menu.checkAll })).toBeEnabled();
    expect(within(menu).getByText('Grace Hopper')).toBeInTheDocument();
    expect(within(menu).getByText(authFr.members.you)).toBeInTheDocument();
    expect(within(menu).queryByRole('button', { name: /^Retirer/u })).not.toBeInTheDocument();

    await click(menu, fr.menu.leave);
    await click(await screen.findByRole('alertdialog'), fr.leave.confirm);

    expect(await screen.findByText(fr.leave.left)).toBeInTheDocument();
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/');
    });
    expect(mocks.lists).toEqual([]);
    expect(screen.queryByText(fr.list.gone)).not.toBeInTheDocument();
  });

  it('goes back to the lists once it is gone', async () => {
    const { mocks, router } = await open('/list-1', receivedList);
    mocks.lists.splice(0);

    act(() => {
      MockEventSource.send({ groceryListId: 'list-1' });
    });

    expect(await screen.findByText(fr.list.gone)).toBeInTheDocument();
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/');
    });
  });
});

describe('live updates', () => {
  it('connects for shared lists only', async () => {
    await open('/list-1', mockGroceryList());
    expect(MockEventSource.connections.size).toBe(0);
  });

  it('moves the products checked by others', async () => {
    const { mocks } = await open('/list-1', ownList);
    expect(MockEventSource.connections.size).toBe(1);
    expect(productLabels()).toEqual(['Milk', 'Eggs']);

    mocks.lists[0]?.products.splice(0, 1, { ...milk, checked: true });
    act(() => {
      MockEventSource.send({ groceryListId: 'list-1' });
    });

    await waitFor(() => {
      expect(productLabels()).toEqual(['Eggs']);
    });
  });

  it('updates the counts of the lists', async () => {
    const { mocks } = await open('/', receivedList);
    expect(screen.getByText('0 / 1')).toBeInTheDocument();

    mocks.lists[0]?.products.splice(0, 1, { ...milk, checked: true });
    act(() => {
      MockEventSource.send({ groceryListId: 'list-1' });
    });

    expect(await screen.findByText('1 / 1')).toBeInTheDocument();
  });
});
