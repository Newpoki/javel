import {
  createGroceryMocks,
  mockGroceryList,
  mockGroceryProduct,
} from '@javel/groceries-data/mocks';
import commonFr from '@javel/shared-ui/i18n/fr.json';
import { act, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';

import fr from '../i18n/fr.json';
import { renderGroceriesAt, scrollToEnd } from '../testing.tsx';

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

function lists(count: number) {
  return Array.from({ length: count }, (_, index) =>
    mockGroceryList({ id: `list-${index + 1}`, name: `List ${index + 1}` }),
  );
}

async function openCardMenu(name: string) {
  await userEvent.click(await screen.findByRole('button', { name: `Options de « ${name} »` }));
  return screen.getByRole('dialog', { name: `Options de « ${name} »` });
}

describe('GroceryListsPage', () => {
  it('shows the lists of the user, linking to each one', async () => {
    const weekend = mockGroceryList({
      products: [
        mockGroceryProduct({ id: 'milk', label: 'Milk', inList: true, checked: true }),
        mockGroceryProduct({ id: 'eggs', label: 'Eggs', inList: false, checked: false }),
      ],
    });
    server.use(...createGroceryMocks({ lists: [weekend] }).handlers);

    await renderGroceriesAt('/');

    const link = await screen.findByRole('link', { name: /Weekend/u });
    expect(link).toHaveAttribute('href', '/list-1');
    expect(within(link).getByText('1 / 1')).toBeInTheDocument();
    expect(
      within(link).getByRole('progressbar', { name: fr.lists.progress.label }),
    ).toHaveAttribute('aria-valuenow', '100');
  });

  it('links to the creation of a list from a floating button', async () => {
    server.use(...createGroceryMocks().handlers);

    await renderGroceriesAt('/');

    expect(await screen.findByRole('link', { name: fr.lists.create })).toHaveAttribute(
      'href',
      '/new',
    );
  });

  it('explains how to start when there is no list', async () => {
    server.use(...createGroceryMocks().handlers);

    await renderGroceriesAt('/');

    expect(
      await screen.findByRole('heading', { level: 2, name: fr.lists.empty.title }),
    ).toBeInTheDocument();
  });

  it('loads more lists when scrolling to the end, with placeholders meanwhile', async () => {
    const mocks = createGroceryMocks({ lists: lists(3), pageSize: 2 });
    server.use(...mocks.handlers);
    await renderGroceriesAt('/');
    await screen.findByRole('link', { name: /List 2/u });
    server.use(
      http.get('/api/grocery-lists', async () => {
        await delay(100);
      }),
    );

    act(() => {
      scrollToEnd();
    });

    await vi.waitFor(() => {
      // Two placeholder cards: a title, a bar, a count and a menu button each.
      expect(document.querySelectorAll('li[aria-hidden] [data-slot="skeleton"]').length).toBe(8);
    });
    expect(await screen.findByRole('link', { name: /List 3/u })).toBeInTheDocument();
    expect(document.querySelector('[data-slot="skeleton"]')).toBeNull();
  });

  it('shows a skeleton of the page while the lists load', async () => {
    server.use(
      http.get('/api/grocery-lists', async () => {
        await delay(400);
      }),
      ...createGroceryMocks({ lists: lists(1) }).handlers,
    );

    await renderGroceriesAt('/');

    expect(await screen.findByRole('main')).toBeInTheDocument();
    await vi.waitFor(() => {
      expect(document.querySelector('[aria-busy="true"]')).not.toBeNull();
    });
    expect(await screen.findByRole('link', { name: /List 1/u })).toBeInTheDocument();
    expect(document.querySelector('[aria-busy="true"]')).toBeNull();
  });

  it('fills the progress bar of a list as its products get checked', async () => {
    const party = mockGroceryList({
      id: 'list-2',
      name: 'Party',
      products: [
        mockGroceryProduct({ id: 'chips', label: 'Chips', inList: true, checked: true }),
        mockGroceryProduct({ id: 'soda', label: 'Soda', inList: true, checked: false }),
        mockGroceryProduct({ id: 'cake', label: 'Cake', inList: true, checked: false }),
        mockGroceryProduct({ id: 'ice', label: 'Ice', inList: true, checked: false }),
      ],
    });
    server.use(...createGroceryMocks({ lists: [party, mockGroceryList()] }).handlers);
    await renderGroceriesAt('/');

    const partyLink = await screen.findByRole('link', { name: /Party/u });
    expect(within(partyLink).getByText('1 / 4')).toBeInTheDocument();
    expect(within(partyLink).getByRole('progressbar')).toHaveAttribute('aria-valuenow', '25');
    const empty = screen.getByRole('link', { name: /Weekend/u });
    expect(within(empty).getByText('0 / 0')).toBeInTheDocument();
    expect(within(empty).getByRole('progressbar')).toHaveAttribute('aria-valuenow', '0');
  });

  it('renames a list from its menu', async () => {
    const mocks = createGroceryMocks({ lists: lists(2) });
    server.use(...mocks.handlers);
    await renderGroceriesAt('/');

    const menu = await openCardMenu('List 1');
    expect(within(menu).getByRole('button', { name: fr.lists.menu.rename })).toBeInTheDocument();
    await userEvent.click(within(menu).getByRole('button', { name: fr.lists.menu.rename }));

    expect(screen.queryByRole('dialog', { name: 'Options de « List 1 »' })).not.toBeInTheDocument();
    const drawer = await screen.findByRole('dialog', { name: fr.rename.title });
    const name = within(drawer).getByRole('textbox', { name: fr.rename.nameLabel });
    expect(name).toHaveValue('List 1');
    expect(name).toHaveFocus();
    await userEvent.clear(name);
    await userEvent.type(name, 'Party');
    await userEvent.click(within(drawer).getByRole('button', { name: fr.rename.save }));

    expect(await screen.findByRole('link', { name: /Party/u })).toBeInTheDocument();
    expect(screen.getByText(fr.rename.saved)).toBeInTheDocument();
    expect(mocks.lists[0]?.name).toBe('Party');
  });

  it('deletes a list from its menu once the deletion is confirmed', async () => {
    const mocks = createGroceryMocks({ lists: lists(2) });
    server.use(...mocks.handlers);
    await renderGroceriesAt('/');

    await userEvent.click(
      within(await openCardMenu('List 1')).getByRole('button', { name: fr.lists.menu.delete }),
    );
    const dialog = await screen.findByRole('alertdialog', { name: 'Supprimer « List 1 » ?' });
    await userEvent.click(
      within(dialog).getByRole('button', { name: commonFr.confirmDelete.cancel }),
    );

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(mocks.lists).toHaveLength(2);

    await userEvent.click(
      within(await openCardMenu('List 1')).getByRole('button', { name: fr.lists.menu.delete }),
    );
    await userEvent.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', {
        name: commonFr.confirmDelete.confirm,
      }),
    );

    expect(await screen.findByText(fr.delete.deleted)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /List 1/u })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /List 2/u })).toBeInTheDocument();
    expect(mocks.lists.map((list) => list.id)).toEqual(['list-2']);
  });

  it('keeps the list when its deletion fails', async () => {
    server.use(
      http.delete('/api/grocery-lists/:groceryListId', () =>
        HttpResponse.json({}, { status: 500 }),
      ),
      ...createGroceryMocks({ lists: lists(1) }).handlers,
    );
    await renderGroceriesAt('/');

    await userEvent.click(
      within(await openCardMenu('List 1')).getByRole('button', { name: fr.lists.menu.delete }),
    );
    await userEvent.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', {
        name: commonFr.confirmDelete.confirm,
      }),
    );

    expect(await screen.findByText(fr.delete.failed)).toBeInTheDocument();
    const dialog = screen.getByRole('alertdialog');
    await userEvent.click(
      within(dialog).getByRole('button', { name: commonFr.confirmDelete.cancel }),
    );
    expect(screen.getByRole('link', { name: /List 1/u })).toBeInTheDocument();
  });
});
