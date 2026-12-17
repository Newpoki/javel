import { createGroceryMocks, mockGroceryList } from '@javel/groceries-data/mocks';
import { act, screen, within } from '@testing-library/react';
import { delay, http } from 'msw';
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

describe('GroceryListsPage', () => {
  it('shows the lists of the user, linking to each one', async () => {
    const weekend = mockGroceryList({
      products: [
        { id: 'milk', label: 'Milk', inList: true, checked: true },
        { id: 'eggs', label: 'Eggs', inList: false, checked: false },
      ],
    });
    server.use(...createGroceryMocks({ lists: [weekend] }).handlers);

    await renderGroceriesAt('/groceries');

    const link = await screen.findByRole('link', { name: /Weekend/u });
    expect(link).toHaveAttribute('href', '/groceries/list-1');
    expect(within(link).getByText('1 produit')).toBeInTheDocument();
  });

  it('links to the creation of a list from a floating button', async () => {
    server.use(...createGroceryMocks().handlers);

    await renderGroceriesAt('/groceries');

    expect(await screen.findByRole('link', { name: fr.lists.create })).toHaveAttribute(
      'href',
      '/groceries/new',
    );
  });

  it('explains how to start when there is no list', async () => {
    server.use(...createGroceryMocks().handlers);

    await renderGroceriesAt('/groceries');

    expect(
      await screen.findByRole('heading', { level: 2, name: fr.lists.empty.title }),
    ).toBeInTheDocument();
  });

  it('loads more lists when scrolling to the end, with placeholders meanwhile', async () => {
    const mocks = createGroceryMocks({ lists: lists(3), pageSize: 2 });
    server.use(...mocks.handlers);
    await renderGroceriesAt('/groceries');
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
      expect(document.querySelectorAll('li[aria-hidden] [data-slot="skeleton"]').length).toBe(4);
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

    await renderGroceriesAt('/groceries');

    expect(await screen.findByRole('main')).toBeInTheDocument();
    await vi.waitFor(() => {
      expect(document.querySelector('[aria-busy="true"]')).not.toBeNull();
    });
    expect(await screen.findByRole('link', { name: /List 1/u })).toBeInTheDocument();
    expect(document.querySelector('[aria-busy="true"]')).toBeNull();
  });
});
