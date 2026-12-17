import { createGroceryMocks, mockGroceryList } from '@javel/groceries-data/mocks';
import type { GroceryProduct } from '@javel/groceries-utils';
import { screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';

import fr from '../i18n/fr.json';
import { renderGroceriesAt } from '../testing.tsx';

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

function product(label: string, overrides: Partial<GroceryProduct> = {}): GroceryProduct {
  return { id: label.toLowerCase(), label, inList: true, checked: false, ...overrides };
}

async function openList(products: GroceryProduct[]) {
  const mocks = createGroceryMocks({ lists: [mockGroceryList({ products })] });
  server.use(...mocks.handlers);
  await renderGroceriesAt('/groceries/list-1');
  await screen.findByRole('heading', { level: 1, name: 'Weekend' });
  return mocks;
}

const toBuy = () => screen.getAllByRole('list')[0];
const showChecked = (count: number) =>
  screen.queryByRole('button', { name: `(${String(count)}) Afficher les produits cochés` });

describe('GroceryListPage', () => {
  it('explains how to add products to an empty list', async () => {
    await openList([product('Eggs', { inList: false })]);

    expect(
      screen.getByRole('heading', { level: 2, name: fr.list.empty.title }),
    ).toBeInTheDocument();
    expect(screen.getByText(fr.list.empty.description)).toBeInTheDocument();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  });

  it('goes back to the lists from the arrow beside the title', async () => {
    await openList([product('Milk')]);

    await userEvent.click(screen.getByRole('link', { name: fr.list.back }));

    expect(
      await screen.findByRole('heading', { level: 1, name: fr.lists.title }),
    ).toBeInTheDocument();
  });

  it('congratulates once every product is in the cart', async () => {
    await openList([product('Milk'), product('Bread', { checked: true })]);
    expect(screen.queryByRole('heading', { name: fr.list.done.title })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('checkbox', { name: 'Milk' }));

    expect(screen.getByRole('heading', { level: 2, name: fr.list.done.title })).toBeInTheDocument();
    expect(screen.getByText(fr.list.done.description)).toBeInTheDocument();
    expect(showChecked(2)).toBeInTheDocument();
  });

  it('lists the products to buy, unchecked, without the history', async () => {
    await openList([product('Milk'), product('Eggs', { inList: false }), product('Bread')]);

    const products = within(toBuy() ?? document.body).getAllByRole('checkbox');
    expect(products.map((row) => row.textContent)).toEqual(['Milk', 'Bread']);
    expect(products[0]).not.toBeChecked();
    expect(showChecked(0)).not.toBeInTheDocument();
  });

  it('moves a checked product to a folded section, and back', async () => {
    const mocks = await openList([product('Milk'), product('Bread')]);

    await userEvent.click(screen.getByRole('checkbox', { name: 'Milk' }));

    const section = showChecked(1);
    expect(section).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('checkbox', { name: 'Milk' })).not.toBeInTheDocument();
    await vi.waitFor(() => {
      expect(mocks.lists[0]?.products[0]?.checked).toBe(true);
    });

    await userEvent.click(section ?? document.body);
    const milk = screen.getByRole('checkbox', { name: 'Milk' });
    expect(milk).toBeChecked();

    await userEvent.click(milk);

    expect(showChecked(1)).not.toBeInTheDocument();
    expect(
      within(toBuy() ?? document.body)
        .getAllByRole('checkbox')
        .map((row) => row.textContent),
    ).toEqual(['Milk', 'Bread']);
  });

  it('puts the product back and tells when checking fails', async () => {
    await openList([product('Milk')]);
    server.use(
      http.patch('/api/grocery-lists/:id/products/:productId', async () => {
        await delay(20);
        return HttpResponse.json({ code: 'PRODUCT_NOT_FOUND' }, { status: 404 });
      }),
    );

    await userEvent.click(screen.getByRole('checkbox', { name: 'Milk' }));

    expect(await screen.findByText(fr.list.checkFailed)).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Milk' })).not.toBeChecked();
  });
});
