import { createGroceryMocks, mockGroceryList } from '@javel/groceries-data/mocks';
import type { GroceryProduct } from '@javel/groceries-utils';
import { toast } from '@javel/shared-ui/components/sonner';
import { fireEvent, screen, within } from '@testing-library/react';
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
  vi.unstubAllGlobals();
  // Toasts outlive the page: the next test would find them.
  toast.dismiss();
  server.resetHandlers();
});
afterAll(() => {
  server.close();
});

function product(label: string, inList: boolean, checked = false): GroceryProduct {
  return { id: label.toLowerCase(), label, inList, checked };
}

async function openDrawer(products: GroceryProduct[]) {
  const mocks = createGroceryMocks({ lists: [mockGroceryList({ products })] });
  server.use(...mocks.handlers);
  await renderGroceriesAt('/list-1');
  await userEvent.click(await screen.findByRole('button', { name: fr.list.addProducts }));
  const drawer = await screen.findByRole('dialog', { name: fr.add.title });
  return { mocks, drawer };
}

const row = (drawer: HTMLElement, label: string) =>
  within(drawer).getByRole('checkbox', { name: label });

describe('AddProductsDrawer', () => {
  it('shows the products checked as in the list, each with a bin', async () => {
    const { drawer } = await openDrawer([product('Milk', true), product('Eggs', true, true)]);

    expect(row(drawer, 'Milk')).not.toBeChecked();
    expect(row(drawer, 'Eggs')).toBeChecked();
    expect(within(drawer).getByRole('button', { name: 'Supprimer Milk' })).toBeInTheDocument();
    expect(within(drawer).getByRole('button', { name: 'Supprimer Eggs' })).toBeInTheDocument();
  });

  it('focuses the search field once the drawer has slid in, not before', async () => {
    const { drawer } = await openDrawer([product('Milk', true)]);
    const search = within(drawer).getByRole('searchbox');

    // Focusing it earlier opens the phone's keyboard while the drawer moves, over it.
    expect(search).not.toHaveFocus();
    fireEvent.animationEnd(drawer);

    expect(search).toHaveFocus();
  });

  it('has no close button on phones, where Escape keeps it open', async () => {
    const { drawer } = await openDrawer([product('Milk', true)]);

    await userEvent.keyboard('{Escape}');

    expect(within(drawer).queryByRole('button', { name: /Fermer/u })).not.toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: fr.add.title })).toBeInTheDocument();
  });

  it('drops the changes on Escape on wider screens', async () => {
    vi.stubGlobal('matchMedia', () => ({
      matches: true,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    const { drawer, mocks } = await openDrawer([product('Milk', true)]);
    await userEvent.click(row(drawer, 'Milk'));

    await userEvent.keyboard('{Escape}');

    expect(screen.queryByRole('dialog', { name: fr.add.title })).not.toBeInTheDocument();
    expect(mocks.lists[0]?.products).toEqual([product('Milk', true)]);
    await userEvent.click(screen.getByRole('button', { name: fr.list.addProducts }));
    expect(row(await screen.findByRole('dialog'), 'Milk')).not.toBeChecked();
  });

  it('checks a product with a tap, and unchecks it with another', async () => {
    const { drawer } = await openDrawer([product('Eggs', true)]);

    await userEvent.click(row(drawer, 'Eggs'));
    expect(row(drawer, 'Eggs')).toBeChecked();
    await userEvent.click(row(drawer, 'Eggs'));
    expect(row(drawer, 'Eggs')).not.toBeChecked();
  });

  it('moves the products checked or unchecked to the other part of the list', async () => {
    const { drawer, mocks } = await openDrawer([
      product('Ail', true, true),
      product('Riz', true, true),
      product('Milk', true),
      product('Eggs', true),
    ]);

    await userEvent.click(row(drawer, 'Milk'));
    await userEvent.type(within(drawer).getByRole('searchbox'), 'Ail');
    await userEvent.click(row(drawer, 'Ail'));
    expect(row(drawer, 'Ail')).not.toBeChecked();
    await userEvent.click(within(drawer).getByRole('button', { name: fr.add.done }));

    expect(await screen.findByText(fr.add.saved)).toBeInTheDocument();
    expect(mocks.lists[0]?.products).toEqual([
      product('Ail', true),
      product('Riz', true, true),
      product('Milk', true, true),
      product('Eggs', true),
    ]);
    await vi.waitFor(() => {
      expect(screen.getAllByRole('checkbox').map((item) => item.textContent)).toEqual([
        'Ail',
        'Eggs',
      ]);
    });
  });

  it('puts the products once taken out of the list back in it, in the cart', async () => {
    const { drawer, mocks } = await openDrawer([product('Milk', false), product('Eggs', false)]);
    expect(row(drawer, 'Eggs')).toBeChecked();

    await userEvent.click(row(drawer, 'Milk'));
    await userEvent.click(within(drawer).getByRole('button', { name: fr.add.done }));

    expect(await screen.findByText(fr.add.saved)).toBeInTheDocument();
    expect(mocks.lists[0]?.products).toEqual([product('Milk', true), product('Eggs', true, true)]);
  });

  it('deletes a product from the list for good with its bin', async () => {
    const { drawer, mocks } = await openDrawer([product('Milk', true), product('Eggs', false)]);

    await userEvent.click(within(drawer).getByRole('button', { name: 'Supprimer Milk' }));

    expect(within(drawer).queryByRole('checkbox', { name: 'Milk' })).not.toBeInTheDocument();
    await vi.waitFor(() => {
      expect(mocks.lists[0]?.products.map((item) => item.label)).toEqual(['Eggs']);
    });
  });

  it('deletes a product typed but not saved yet without calling the API', async () => {
    const { drawer } = await openDrawer([]);

    await userEvent.type(within(drawer).getByRole('searchbox'), 'Bread{Enter}');
    await userEvent.click(within(drawer).getByRole('button', { name: 'Supprimer Bread' }));

    expect(within(drawer).queryByRole('checkbox', { name: 'Bread' })).not.toBeInTheDocument();
  });

  it('puts the product back and tells when deleting it fails', async () => {
    const { drawer } = await openDrawer([product('Milk', true)]);
    server.use(
      http.delete('/api/grocery-lists/:id/products/:productId', () =>
        HttpResponse.json({ code: 'PRODUCT_NOT_FOUND' }, { status: 404 }),
      ),
    );

    await userEvent.click(within(drawer).getByRole('button', { name: 'Supprimer Milk' }));

    expect(await screen.findByText(fr.product.deleteFailed)).toBeInTheDocument();
    expect(row(drawer, 'Milk')).not.toBeChecked();
  });

  it('filters products while searching, ignoring case and accents', async () => {
    const { drawer } = await openDrawer([product('Pâtes', false), product('Riz', false)]);

    await userEvent.type(within(drawer).getByRole('searchbox'), 'pat');

    expect(row(drawer, 'Pâtes')).toBeInTheDocument();
    expect(within(drawer).queryByRole('checkbox', { name: 'Riz' })).not.toBeInTheDocument();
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
    expect(search).toHaveFocus();
    expect(row(drawer, 'Fresh bread')).not.toBeChecked();
  });

  it('saves the selection, tells it and closes', async () => {
    const { drawer, mocks } = await openDrawer([product('Milk', true), product('Eggs', false)]);
    await userEvent.click(row(drawer, 'Eggs'));
    await userEvent.click(within(drawer).getByRole('button', { name: 'Supprimer Milk' }));
    await userEvent.type(within(drawer).getByRole('searchbox'), 'Bread{Enter}');

    await userEvent.click(within(drawer).getByRole('button', { name: fr.add.done }));

    expect(await screen.findByText(fr.add.saved)).toBeInTheDocument();
    await vi.waitFor(() => {
      expect(screen.queryByRole('dialog', { name: fr.add.title })).not.toBeInTheDocument();
    });
    expect(mocks.lists[0]?.products.map(({ label, inList }) => ({ label, inList }))).toEqual([
      { label: 'Eggs', inList: true },
      { label: 'Bread', inList: true },
    ]);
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
});
