import {
  createGroceryMocks,
  mockGroceryList,
  mockGroceryProduct,
} from '@javel/groceries-data/mocks';
import type { GroceryProduct } from '@javel/groceries-utils';
import { toast } from '@javel/shared-ui/components/sonner';
import commonFr from '@javel/shared-ui/i18n/fr.json';
import { screen, within } from '@testing-library/react';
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

const eggs = mockGroceryProduct({ id: 'eggs', label: 'Eggs' });

async function openMilk(details: Partial<GroceryProduct> = {}) {
  const products = [mockGroceryProduct(details), eggs];
  const mocks = createGroceryMocks({ lists: [mockGroceryList({ products })] });
  server.use(...mocks.handlers);
  await renderGroceriesAt('/list-1');
  await userEvent.click(await screen.findByRole('button', { name: 'Modifier Milk' }));
  const drawer = await screen.findByRole('dialog', { name: fr.product.title });
  return { mocks, drawer };
}

const field = (drawer: HTMLElement, name: string) => within(drawer).getByRole('textbox', { name });
const save = (drawer: HTMLElement) =>
  userEvent.click(within(drawer).getByRole('button', { name: fr.product.save }));
const askDeletion = async (drawer: HTMLElement) => {
  await userEvent.click(within(drawer).getByRole('button', { name: fr.product.delete }));
  return screen.findByRole('alertdialog', { name: 'Supprimer « Milk » ?' });
};

describe('EditProductDrawer', () => {
  it('saves the name and details of a product, without checking it', async () => {
    const { mocks, drawer } = await openMilk();

    await userEvent.clear(field(drawer, fr.product.nameLabel));
    await userEvent.type(field(drawer, fr.product.nameLabel), 'Oat milk');
    await userEvent.type(field(drawer, fr.product.quantityLabel), '1,5 x');
    await userEvent.type(field(drawer, fr.product.unitLabel), 'l');
    await userEvent.type(field(drawer, fr.product.notesLabel), 'Before Friday');
    await userEvent.type(field(drawer, fr.product.priceLabel), '2.499');
    await save(drawer);

    await vi.waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(mocks.lists[0]?.products[0]).toEqual(
      mockGroceryProduct({
        label: 'Oat milk',
        quantity: 1.5,
        unit: 'l',
        notes: 'Before Friday',
        price: 2.49,
      }),
    );
    expect(productLabels()).toEqual(['Oat milk', 'Eggs']);
  });

  it('shows the saved details, and clears those emptied', async () => {
    const { mocks, drawer } = await openMilk({ quantity: 1.5, unit: 'l', notes: 'Hi', price: 2 });
    const quantity = field(drawer, fr.product.quantityLabel);
    expect(quantity).toHaveValue('1,5');
    expect(field(drawer, fr.product.unitLabel)).toHaveValue('l');
    expect(field(drawer, fr.product.notesLabel)).toHaveValue('Hi');

    await userEvent.clear(quantity);
    await save(drawer);

    await vi.waitFor(() => {
      expect(mocks.lists[0]?.products[0]?.quantity).toBeNull();
    });
  });

  it('multiplies the price by the quantity, or by one without any', async () => {
    const { drawer } = await openMilk();
    const total = within(drawer).getByRole('status');
    expect(total).toHaveTextContent(fr.product.noTotal);

    await userEvent.type(field(drawer, fr.product.priceLabel), '2,5');
    expect(total).toHaveTextContent('2,50 €');

    await userEvent.type(field(drawer, fr.product.quantityLabel), '3');
    expect(total).toHaveTextContent('7,50 €');
  });

  it('suggests units while their field has the focus, which it keeps', async () => {
    const { drawer } = await openMilk();
    const presets = () => within(drawer).queryByRole('group', { name: fr.product.unitPresets });
    expect(presets()).not.toBeInTheDocument();

    const unit = field(drawer, fr.product.unitLabel);
    await userEvent.click(unit);
    await userEvent.click(within(drawer).getByRole('button', { name: 'kg' }));

    expect(unit).toHaveValue('kg');
    expect(unit).toHaveFocus();
    expect(within(drawer).getByRole('button', { name: 'kg', pressed: true })).toBeInTheDocument();

    await userEvent.click(field(drawer, fr.product.notesLabel));
    expect(presets()).not.toBeInTheDocument();
  });

  it('asks for a name, which no other product of the list has', async () => {
    const { mocks, drawer } = await openMilk();
    const name = field(drawer, fr.product.nameLabel);

    await userEvent.clear(name);
    await save(drawer);
    expect(within(drawer).getByText(fr.product.errors.required)).toBeInTheDocument();

    await userEvent.type(name, 'eggs');
    await save(drawer);
    expect(await within(drawer).findByText(fr.product.errors.taken)).toBeInTheDocument();
    expect(mocks.lists[0]?.products[0]?.label).toBe('Milk');

    await userEvent.type(name, ' bio');
    expect(within(drawer).queryByRole('alert')).not.toBeInTheDocument();
  });

  it('tells when saving fails, and stays open', async () => {
    const { drawer } = await openMilk();
    server.use(
      http.put('/api/grocery-lists/:id/products/:productId', () =>
        HttpResponse.json({}, { status: 500 }),
      ),
    );

    await save(drawer);

    expect(await within(drawer).findByText(fr.product.saveFailed)).toBeInTheDocument();
  });

  it('deletes the product once confirmed', async () => {
    const { mocks, drawer } = await openMilk();

    await userEvent.click(
      within(await askDeletion(drawer)).getByRole('button', {
        name: commonFr.confirmDelete.cancel,
      }),
    );
    expect(mocks.lists[0]?.products).toHaveLength(2);

    await userEvent.click(
      within(await askDeletion(drawer)).getByRole('button', {
        name: commonFr.confirmDelete.confirm,
      }),
    );

    await vi.waitFor(() => {
      expect(mocks.lists[0]?.products).toEqual([eggs]);
    });
    await vi.waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(productLabels()).toEqual(['Eggs']);
    });
  });

  it('puts the product back and tells when deleting it fails', async () => {
    const { drawer } = await openMilk();
    server.use(
      http.delete('/api/grocery-lists/:id/products/:productId', () =>
        HttpResponse.json({ code: 'PRODUCT_NOT_FOUND' }, { status: 404 }),
      ),
    );

    await userEvent.click(
      within(await askDeletion(drawer)).getByRole('button', {
        name: commonFr.confirmDelete.confirm,
      }),
    );

    expect(await screen.findByText(fr.product.deleteFailed)).toBeInTheDocument();
    await vi.waitFor(() => {
      expect(productLabels()).toEqual(['Milk', 'Eggs']);
    });
  });
});
