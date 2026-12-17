import { createGroceryMocks, mockGroceryList } from '@javel/groceries-data/mocks';
import type { GroceryProduct } from '@javel/groceries-utils';
import { screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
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

function product(label: string, inList: boolean): GroceryProduct {
  return { id: label.toLowerCase(), label, inList, checked: false };
}

async function openDrawer(products: GroceryProduct[]) {
  const mocks = createGroceryMocks({ lists: [mockGroceryList({ products })] });
  server.use(...mocks.handlers);
  await renderGroceriesAt('/groceries/list-1');
  await userEvent.click(await screen.findByRole('button', { name: fr.list.addProducts }));
  const drawer = await screen.findByRole('dialog', { name: fr.add.title });
  return { mocks, drawer };
}

const row = (drawer: HTMLElement, label: string) =>
  within(drawer).getByRole('button', { name: label });

describe('AddProductsDrawer', () => {
  it('lists the products the list ever had, those in the list selected', async () => {
    const { drawer } = await openDrawer([product('Milk', true), product('Eggs', false)]);

    expect(row(drawer, 'Milk')).toHaveAttribute('aria-pressed', 'true');
    expect(row(drawer, 'Eggs')).toHaveAttribute('aria-pressed', 'false');
    expect(within(drawer).getByRole('button', { name: 'Retirer Milk' })).toBeInTheDocument();
    expect(within(drawer).queryByRole('button', { name: 'Retirer Eggs' })).not.toBeInTheDocument();
  });

  it('selects a product with a tap and unselects it with the remove button only', async () => {
    const { drawer } = await openDrawer([product('Eggs', false)]);

    await userEvent.click(row(drawer, 'Eggs'));
    expect(row(drawer, 'Eggs')).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(row(drawer, 'Eggs'));
    expect(row(drawer, 'Eggs')).toHaveAttribute('aria-pressed', 'true');

    await userEvent.click(within(drawer).getByRole('button', { name: 'Retirer Eggs' }));
    expect(row(drawer, 'Eggs')).toHaveAttribute('aria-pressed', 'false');
  });

  it('filters products while searching, ignoring case and accents', async () => {
    const { drawer } = await openDrawer([product('Pâtes', false), product('Riz', false)]);

    await userEvent.type(within(drawer).getByRole('searchbox'), 'pat');

    expect(row(drawer, 'Pâtes')).toBeInTheDocument();
    expect(within(drawer).queryByRole('button', { name: 'Riz' })).not.toBeInTheDocument();
  });

  it('suggests adding what was typed when no product has that name', async () => {
    const { drawer } = await openDrawer([product('Milk', true)]);
    const search = within(drawer).getByRole('searchbox');

    await userEvent.type(search, 'milk');
    expect(within(drawer).queryByRole('button', { name: /Ajouter/u })).not.toBeInTheDocument();

    await userEvent.clear(search);
    await userEvent.type(search, '  Fresh   bread ');
    await userEvent.click(within(drawer).getByRole('button', { name: 'Ajouter « Fresh bread »' }));

    expect(search).toHaveValue('');
    expect(row(drawer, 'Fresh bread')).toHaveAttribute('aria-pressed', 'true');
  });

  it('saves the selection, tells it and closes', async () => {
    const { drawer, mocks } = await openDrawer([product('Milk', true), product('Eggs', false)]);
    await userEvent.click(row(drawer, 'Eggs'));
    await userEvent.click(within(drawer).getByRole('button', { name: 'Retirer Milk' }));
    await userEvent.type(within(drawer).getByRole('searchbox'), 'Bread{Enter}');

    await userEvent.click(within(drawer).getByRole('button', { name: fr.add.done }));

    expect(await screen.findByText(fr.add.saved)).toBeInTheDocument();
    await vi.waitFor(() => {
      expect(screen.queryByRole('dialog', { name: fr.add.title })).not.toBeInTheDocument();
    });
    expect(
      mocks.lists[0]?.products.filter((item) => item.inList).map((item) => item.label),
    ).toEqual(['Eggs', 'Bread']);
    expect(screen.getAllByRole('checkbox').map((item) => item.textContent)).toEqual([
      'Eggs',
      'Bread',
    ]);
  });

  it('stays open and tells when saving fails', async () => {
    const { drawer } = await openDrawer([product('Milk', true)]);
    server.use(
      http.put('/api/grocery-lists/:id/products', () => HttpResponse.json({}, { status: 500 })),
    );

    await userEvent.click(within(drawer).getByRole('button', { name: fr.add.done }));

    expect(await screen.findByText(fr.add.failed)).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: fr.add.title })).toBeInTheDocument();
  });

  it('starts again from the saved list when reopened', async () => {
    const { drawer } = await openDrawer([product('Eggs', false)]);
    await userEvent.click(row(drawer, 'Eggs'));
    await userEvent.click(within(drawer).getByRole('button', { name: fr.add.close }));
    await vi.waitFor(() => {
      expect(screen.queryByRole('dialog', { name: fr.add.title })).not.toBeInTheDocument();
    });

    await userEvent.click(screen.getByRole('button', { name: fr.list.addProducts }));
    const reopened = await screen.findByRole('dialog', { name: fr.add.title });

    expect(row(reopened, 'Eggs')).toHaveAttribute('aria-pressed', 'false');
  });
});
