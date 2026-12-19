import {
  createGroceryMocks,
  mockGroceryList,
  mockGroceryProduct,
} from '@javel/groceries-data/mocks';
import type { GroceryProduct } from '@javel/groceries-utils';
import commonFr from '@javel/shared-ui/i18n/fr.json';
import { screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { create as createConfetti } from 'canvas-confetti';
import { delay, http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';

import fr from '../i18n/fr.json';
import { productLabels, renderGroceriesAt } from '../testing.tsx';
import { SETTLE_DELAY } from './use-settling-products.ts';

const server = setupServer();

beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
});
afterEach(() => {
  vi.mocked(createConfetti).mockClear();
  vi.unstubAllGlobals();
  server.resetHandlers();
});
afterAll(() => {
  server.close();
});

function product(label: string, overrides: Partial<GroceryProduct> = {}): GroceryProduct {
  return mockGroceryProduct({ id: label.toLowerCase(), label, ...overrides });
}

async function openList(products: GroceryProduct[]) {
  const mocks = createGroceryMocks({ lists: [mockGroceryList({ products })] });
  server.use(...mocks.handlers);
  await renderGroceriesAt('/list-1');
  await screen.findByRole('heading', { level: 1, name: 'Weekend' });
  return mocks;
}

const toBuy = () => screen.getAllByRole('list')[0];
const showChecked = (count: number) =>
  screen.queryByRole('button', { name: `(${String(count)}) Afficher les produits cochés` });

async function openMenu() {
  await userEvent.click(screen.getByRole('button', { name: fr.menu.open }));
  return screen.getByRole('dialog', { name: fr.menu.title });
}

describe('GroceryListPage', () => {
  it('explains how to add products to an empty list', async () => {
    await openList([product('Eggs', { inList: false })]);

    expect(
      screen.getByRole('heading', { level: 2, name: fr.list.empty.title }),
    ).toBeInTheDocument();
    expect(screen.getByText(fr.list.empty.description)).toBeInTheDocument();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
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
    expect(createConfetti).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('checkbox', { name: 'Milk' }));

    expect(
      await screen.findByRole('heading', { level: 2, name: fr.list.done.title }),
    ).toBeInTheDocument();
    expect(screen.getByText(fr.list.done.description)).toBeInTheDocument();
    expect(showChecked(2)).toBeInTheDocument();
    // Thrown right after the message is shown.
    await vi.waitFor(() => {
      expect(createConfetti).toHaveBeenCalledOnce();
    });
  });

  it('does not celebrate again a list which was already done', async () => {
    await openList([product('Milk', { checked: true })]);

    expect(screen.getByRole('heading', { level: 2, name: fr.list.done.title })).toBeInTheDocument();
    expect(createConfetti).not.toHaveBeenCalled();
  });

  it('lists the products to buy, unchecked, without the history', async () => {
    await openList([product('Milk'), product('Eggs', { inList: false }), product('Bread')]);

    const products = within(toBuy() ?? document.body).getAllByRole('checkbox');
    expect(productLabels(toBuy())).toEqual(['Milk', 'Bread']);
    expect(products[0]).not.toBeChecked();
    expect(showChecked(0)).not.toBeInTheDocument();
  });

  it('moves a checked product to a folded section, and back', async () => {
    const mocks = await openList([product('Milk'), product('Bread')]);

    await userEvent.click(screen.getByRole('checkbox', { name: 'Milk' }));

    await vi.waitFor(() => {
      expect(showChecked(1)).toBeInTheDocument();
    });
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

    await vi.waitFor(() => {
      expect(showChecked(1)).not.toBeInTheDocument();
    });
    expect(productLabels(toBuy())).toEqual(['Milk', 'Bread']);
  });

  it('keeps a tapped product in place for a while, showing its new state', async () => {
    const mocks = await openList([product('Milk'), product('Bread')]);

    await userEvent.click(screen.getByRole('checkbox', { name: 'Milk' }));

    expect(screen.getByRole('checkbox', { name: 'Milk' })).toBeChecked();
    expect(screen.getByText('Milk')).toHaveClass('line-through');
    expect(productLabels(toBuy())).toEqual(['Milk', 'Bread']);
    expect(showChecked(1)).not.toBeInTheDocument();
    // Saving does not wait for the move.
    await vi.waitFor(() => {
      expect(mocks.lists[0]?.products[0]?.checked).toBe(true);
    });
    expect(productLabels(toBuy())).toEqual(['Milk', 'Bread']);

    await vi.waitFor(() => {
      expect(productLabels(toBuy())).toEqual(['Bread']);
    });
  });

  it('leaves a product checked by mistake, then unchecked at once, where it is', async () => {
    await openList([product('Milk'), product('Bread')]);

    await userEvent.click(screen.getByRole('checkbox', { name: 'Milk' }));
    await userEvent.click(screen.getByRole('checkbox', { name: 'Milk' }));
    await delay(SETTLE_DELAY + 100);

    expect(screen.getByRole('checkbox', { name: 'Milk' })).not.toBeChecked();
    expect(productLabels(toBuy())).toEqual(['Milk', 'Bread']);
    expect(showChecked(1)).not.toBeInTheDocument();
  });

  it('moves every product checked in a row', async () => {
    await openList([product('Milk'), product('Bread'), product('Eggs')]);

    await userEvent.click(screen.getByRole('checkbox', { name: 'Milk' }));
    await userEvent.click(screen.getByRole('checkbox', { name: 'Bread' }));

    await vi.waitFor(() => {
      expect(showChecked(2)).toBeInTheDocument();
    });
    expect(productLabels(toBuy())).toEqual(['Eggs']);
  });

  it('shows how much is in the cart in a bar, which follows the checks', async () => {
    await openList([
      product('Milk'),
      product('Bread', { checked: true }),
      product('Eggs', { inList: false }),
    ]);
    const bar = screen.getByRole('progressbar', { name: fr.lists.progress.label });
    expect(bar).toHaveAttribute('aria-valuenow', '50');
    expect(bar).toHaveAttribute('aria-valuetext', '1 / 2');

    await userEvent.click(screen.getByRole('checkbox', { name: 'Milk' }));

    expect(bar).toHaveAttribute('aria-valuenow', '100');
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

  it('has no bin: products are deleted from the drawer', async () => {
    await openList([product('Milk'), product('Bread', { checked: true })]);
    await userEvent.click(showChecked(1) ?? document.body);

    expect(screen.getAllByRole('checkbox')).toHaveLength(2);
    expect(screen.queryByRole('button', { name: /^Supprimer/u })).not.toBeInTheDocument();
  });

  describe('options menu', () => {
    it('renames the list from a drawer opened by the menu', async () => {
      const mocks = await openList([product('Milk')]);

      await userEvent.click(within(await openMenu()).getByRole('button', { name: fr.menu.rename }));

      expect(screen.queryByRole('dialog', { name: fr.menu.title })).not.toBeInTheDocument();
      const drawer = await screen.findByRole('dialog', { name: fr.rename.title });
      const name = within(drawer).getByRole('textbox', { name: fr.rename.nameLabel });
      expect(name).toHaveValue('Weekend');
      expect(name).toHaveFocus();

      await userEvent.clear(name);
      await userEvent.click(within(drawer).getByRole('button', { name: fr.rename.save }));
      expect(within(drawer).getByText(fr.new.errors.required)).toBeInTheDocument();

      await userEvent.type(name, 'Party');
      await userEvent.click(within(drawer).getByRole('button', { name: fr.rename.save }));

      expect(await screen.findByRole('heading', { level: 1, name: 'Party' })).toBeInTheDocument();
      expect(screen.getByText(fr.rename.saved)).toBeInTheDocument();
      expect(screen.queryByRole('dialog', { name: fr.rename.title })).not.toBeInTheDocument();
      expect(mocks.lists[0]?.name).toBe('Party');
    });

    it('opens as centred dialogs on wider screens', async () => {
      vi.stubGlobal('matchMedia', () => ({
        matches: true,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }));
      await openList([product('Milk')]);

      const menu = await openMenu();
      expect(menu).toHaveAttribute('data-slot', 'dialog-content');
      await userEvent.click(within(menu).getByRole('button', { name: fr.menu.rename }));

      const dialog = await screen.findByRole('dialog', { name: fr.rename.title });
      expect(dialog).toHaveAttribute('data-slot', 'dialog-content');
      expect(within(dialog).getByRole('textbox', { name: fr.rename.nameLabel })).toHaveFocus();
    });

    it('checks then unchecks every product', async () => {
      const mocks = await openList([product('Milk'), product('Bread', { checked: true })]);

      const menu = await openMenu();
      await userEvent.click(within(menu).getByRole('button', { name: fr.menu.checkAll }));

      expect(
        screen.getByRole('heading', { level: 2, name: fr.list.done.title }),
      ).toBeInTheDocument();
      expect(showChecked(2)).toBeInTheDocument();
      await vi.waitFor(() => {
        expect(mocks.lists[0]?.products.every((item) => item.checked)).toBe(true);
      });

      const again = await openMenu();
      expect(within(again).getByRole('button', { name: fr.menu.checkAll })).toBeDisabled();
      await userEvent.click(within(again).getByRole('button', { name: fr.menu.uncheckAll }));

      expect(showChecked(2)).not.toBeInTheDocument();
      expect(productLabels(toBuy())).toEqual(['Milk', 'Bread']);
    });

    it('deletes the list after confirmation, then shows the lists', async () => {
      const mocks = await openList([product('Milk')]);

      await userEvent.click(within(await openMenu()).getByRole('button', { name: fr.menu.delete }));
      const dialog = await screen.findByRole('alertdialog', { name: 'Supprimer « Weekend » ?' });
      await userEvent.click(
        within(dialog).getByRole('button', { name: commonFr.confirmDelete.confirm }),
      );

      expect(
        await screen.findByRole('heading', { level: 1, name: fr.lists.title }),
      ).toBeInTheDocument();
      expect(screen.getByText(fr.delete.deleted)).toBeInTheDocument();
      expect(mocks.lists).toEqual([]);
    });
  });
});
