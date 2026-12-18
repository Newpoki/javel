import type { Authenticate } from '@javel/auth-api';
import type { GroceryListDetail, GroceryListPage } from '@javel/groceries-utils';
import Fastify, { type FastifyInstance } from 'fastify';

import { groceryRoutes } from './grocery-routes.ts';
import { createInMemoryGroceryRepository } from './in-memory-repository.ts';

/** Tests sign requests in with an `x-user` header. */
const authenticate: Authenticate = async (request) => {
  const user = request.headers['x-user'];
  return typeof user === 'string'
    ? { id: user, email: `${user}@example.com`, isAdmin: false }
    : null;
};

let app: FastifyInstance;
let clock: number;

beforeEach(async () => {
  clock = Date.parse('2026-12-17T10:00:00.000Z');
  const repository = createInMemoryGroceryRepository({ now: () => new Date((clock += 1000)) });
  app = Fastify();
  await app.register(groceryRoutes, { repository, authenticate });
});

afterEach(async () => {
  await app.close();
});

async function createList(user: string, name: string) {
  const response = await app.inject({
    method: 'POST',
    url: '/api/grocery-lists',
    headers: { 'x-user': user },
    payload: { name },
  });
  expect(response.statusCode).toBe(201);
  return response.json<{ id: string }>().id;
}

async function saveProducts(user: string, listId: string, labels: string[], changes: object = {}) {
  return app.inject({
    method: 'PUT',
    url: `/api/grocery-lists/${listId}/products`,
    headers: { 'x-user': user },
    payload: { labels, ...changes },
  });
}

describe('grocery list routes', () => {
  it('requires a signed-in user', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/grocery-lists' });

    expect(response.statusCode).toBe(401);
    expect(response.json()).toEqual({ code: 'AUTH_REQUIRED' });
  });

  it('creates a list with a trimmed name and rejects blank names', async () => {
    const id = await createList('ada', '  Weekend  ');
    const blank = await app.inject({
      method: 'POST',
      url: '/api/grocery-lists',
      headers: { 'x-user': 'ada' },
      payload: { name: '   ' },
    });

    const list = await app.inject({
      method: 'GET',
      url: `/api/grocery-lists/${id}`,
      headers: { 'x-user': 'ada' },
    });
    expect(list.json()).toEqual({
      id,
      name: 'Weekend',
      products: [],
      role: 'owner',
      shared: false,
      owner: { id: 'ada', name: 'ada', image: null },
      members: [],
    });
    expect(blank.statusCode).toBe(400);
  });

  it('only shows a list to its owner', async () => {
    const id = await createList('ada', 'Ada’s list');

    const otherList = await app.inject({
      method: 'GET',
      url: `/api/grocery-lists/${id}`,
      headers: { 'x-user': 'grace' },
    });
    const otherLists = await app.inject({
      method: 'GET',
      url: '/api/grocery-lists',
      headers: { 'x-user': 'grace' },
    });
    const otherSave = await saveProducts('grace', id, ['Milk']);

    expect(otherList.statusCode).toBe(404);
    expect(otherList.json()).toEqual({ code: 'GROCERY_LIST_NOT_FOUND' });
    expect(otherLists.json()).toEqual({ items: [], nextCursor: null });
    expect(otherSave.statusCode).toBe(404);
  });

  it('pages lists from the newest, without duplicates', async () => {
    for (const name of ['One', 'Two', 'Three', 'Four', 'Five']) {
      await createList('ada', name);
    }

    const names: string[] = [];
    let cursor: string | null = null;
    do {
      const query: string = cursor === null ? '?limit=2' : `?limit=2&cursor=${cursor}`;
      const response = await app.inject({
        method: 'GET',
        url: `/api/grocery-lists${query}`,
        headers: { 'x-user': 'ada' },
      });
      const page = response.json<GroceryListPage>();
      names.push(...page.items.map((item) => item.name));
      ({ nextCursor: cursor } = page);
    } while (cursor !== null);

    expect(names).toEqual(['Five', 'Four', 'Three', 'Two', 'One']);
  });

  it('rejects an invalid cursor', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/api/grocery-lists?cursor=nope',
      headers: { 'x-user': 'ada' },
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toEqual({ code: 'INVALID_CURSOR' });
  });

  it('adds products to a list, leaving the others as they are', async () => {
    const id = await createList('ada', 'Weekend');
    const first = (await saveProducts('ada', id, ['Milk', 'Eggs'])).json<GroceryListDetail>();
    const milk = first.products.find((product) => product.label === 'Milk');
    if (milk === undefined) {
      throw new Error('Milk was not saved.');
    }
    await app.inject({
      method: 'PATCH',
      url: `/api/grocery-lists/${id}/products/${milk.id}`,
      headers: { 'x-user': 'ada' },
      payload: { checked: true },
    });

    const second = await saveProducts('ada', id, ['milk', 'Bread', 'Bread']);

    expect(second.statusCode).toBe(200);
    expect(
      second.json<GroceryListDetail>().products.map(({ label, inList, checked }) => ({
        label,
        inList,
        checked,
      })),
    ).toEqual([
      { label: 'Milk', inList: true, checked: true },
      { label: 'Eggs', inList: true, checked: false },
      { label: 'Bread', inList: true, checked: false },
    ]);
    const lists = await app.inject({
      method: 'GET',
      url: '/api/grocery-lists',
      headers: { 'x-user': 'ada' },
    });
    expect(lists.json<GroceryListPage>().items[0]).toMatchObject({
      productCount: 3,
      checkedCount: 1,
    });

    const third = await saveProducts('ada', id, ['Milk', 'Bread', 'Rice'], {
      check: ['Bread', 'Rice'],
      uncheck: ['Milk'],
    });
    const checked = third
      .json<GroceryListDetail>()
      .products.filter((product) => product.inList)
      .map((product) => [product.label, product.checked]);
    expect(Object.fromEntries(checked)).toEqual({
      Milk: false,
      Eggs: false,
      Bread: true,
      Rice: true,
    });
  });

  it('checks and unchecks a product of the list only', async () => {
    const id = await createList('ada', 'Weekend');
    const [milk] = (await saveProducts('ada', id, ['Milk'])).json<GroceryListDetail>().products;
    if (milk === undefined) {
      throw new Error('Milk was not saved.');
    }
    const check = (checked: boolean, user = 'ada') =>
      app.inject({
        method: 'PATCH',
        url: `/api/grocery-lists/${id}/products/${milk.id}`,
        headers: { 'x-user': user },
        payload: { checked },
      });

    expect((await check(true)).json()).toEqual({ ...milk, checked: true });
    expect((await check(false)).json()).toEqual({ ...milk, checked: false });
    expect((await check(true, 'grace')).statusCode).toBe(404);

    await app.inject({
      method: 'DELETE',
      url: `/api/grocery-lists/${id}/products/${milk.id}`,
      headers: { 'x-user': 'ada' },
    });
    expect((await check(true)).json()).toEqual({ code: 'PRODUCT_NOT_FOUND' });
  });

  it('updates the name and details of a product, refusing a name already taken', async () => {
    const id = await createList('ada', 'Weekend');
    const [milk] = (
      await saveProducts('ada', id, ['Milk', 'Eggs', 'Flour'])
    ).json<GroceryListDetail>().products;
    if (milk === undefined) {
      throw new Error('Milk was not saved.');
    }
    expect(milk).toMatchObject({ quantity: null, unit: null, notes: null, price: null });
    const details = { label: 'Milk', quantity: 1.5, unit: 'l', notes: 'Fresh', price: 1.2 };
    const update = (changes: object, user = 'ada') =>
      app.inject({
        method: 'PUT',
        url: `/api/grocery-lists/${id}/products/${milk.id}`,
        headers: { 'x-user': user },
        payload: { ...details, ...changes },
      });

    expect((await update({ label: ' Oat  milk ' })).json()).toEqual({
      ...milk,
      ...details,
      label: 'Oat milk',
    });
    expect((await update({ label: 'MILK', price: 1.239, unit: ' ', notes: '' })).json()).toEqual({
      ...milk,
      ...details,
      label: 'MILK',
      price: 1.24,
      unit: null,
      notes: null,
    });
    for (const label of ['eggs', 'Flour']) {
      const taken = await update({ label });
      expect(taken.statusCode).toBe(409);
      expect(taken.json()).toEqual({ code: 'PRODUCT_LABEL_TAKEN' });
    }
    expect((await update({ label: ' ' })).statusCode).toBe(400);
    expect((await update({ quantity: -1 })).statusCode).toBe(400);
    expect((await update({ price: 100_000 })).statusCode).toBe(400);
    expect((await update({}, 'grace')).statusCode).toBe(404);
  });

  it('deletes a product of the list for good', async () => {
    const id = await createList('ada', 'Weekend');
    const [milk, eggs] = (await saveProducts('ada', id, ['Milk', 'Eggs'])).json<GroceryListDetail>()
      .products;
    if (milk === undefined || eggs === undefined) {
      throw new Error('The products were not saved.');
    }
    const remove = (productId: string, user = 'ada') =>
      app.inject({
        method: 'DELETE',
        url: `/api/grocery-lists/${id}/products/${productId}`,
        headers: { 'x-user': user },
      });

    expect((await remove(milk.id, 'grace')).statusCode).toBe(404);
    expect((await remove(milk.id)).statusCode).toBe(204);
    expect((await remove(eggs.id)).statusCode).toBe(204);
    expect((await remove(milk.id)).json()).toEqual({ code: 'PRODUCT_NOT_FOUND' });

    const list = await app.inject({
      method: 'GET',
      url: `/api/grocery-lists/${id}`,
      headers: { 'x-user': 'ada' },
    });
    expect(list.json<GroceryListDetail>().products).toEqual([]);
  });

  it('renames a list of its owner only', async () => {
    const id = await createList('ada', 'Weekend');

    const renamed = await app.inject({
      method: 'PATCH',
      url: `/api/grocery-lists/${id}`,
      headers: { 'x-user': 'ada' },
      payload: { name: '  Party  ' },
    });
    const blank = await app.inject({
      method: 'PATCH',
      url: `/api/grocery-lists/${id}`,
      headers: { 'x-user': 'ada' },
      payload: { name: ' ' },
    });
    const byOther = await app.inject({
      method: 'PATCH',
      url: `/api/grocery-lists/${id}`,
      headers: { 'x-user': 'grace' },
      payload: { name: 'Mine' },
    });

    expect(renamed.json()).toMatchObject({ id, name: 'Party', products: [] });
    expect(blank.statusCode).toBe(400);
    expect(byOther.statusCode).toBe(404);
  });

  it('deletes a list of its owner only', async () => {
    const id = await createList('ada', 'Weekend');
    await saveProducts('ada', id, ['Milk']);

    const byOther = await app.inject({
      method: 'DELETE',
      url: `/api/grocery-lists/${id}`,
      headers: { 'x-user': 'grace' },
    });
    const deleted = await app.inject({
      method: 'DELETE',
      url: `/api/grocery-lists/${id}`,
      headers: { 'x-user': 'ada' },
    });
    const list = await app.inject({
      method: 'GET',
      url: `/api/grocery-lists/${id}`,
      headers: { 'x-user': 'ada' },
    });
    const lists = await app.inject({
      method: 'GET',
      url: '/api/grocery-lists',
      headers: { 'x-user': 'ada' },
    });

    expect(byOther.statusCode).toBe(404);
    expect(deleted.statusCode).toBe(204);
    expect(list.statusCode).toBe(404);
    expect(lists.json<GroceryListPage>().items).toEqual([]);
  });

  it('checks or unchecks every product of a list at once', async () => {
    const id = await createList('ada', 'Weekend');
    await saveProducts('ada', id, ['Milk', 'Eggs']);

    const setAll = (user: string, checked: boolean) =>
      app.inject({
        method: 'PATCH',
        url: `/api/grocery-lists/${id}/products`,
        headers: { 'x-user': user },
        payload: { checked },
      });
    const checkedOf = (response: Awaited<ReturnType<typeof setAll>>) =>
      response
        .json<GroceryListDetail>()
        .products.map(({ label, inList, checked }) => ({ label, inList, checked }));

    expect(checkedOf(await setAll('ada', true))).toEqual([
      { label: 'Milk', inList: true, checked: true },
      { label: 'Eggs', inList: true, checked: true },
    ]);
    expect(checkedOf(await setAll('ada', false))).toEqual([
      { label: 'Milk', inList: true, checked: false },
      { label: 'Eggs', inList: true, checked: false },
    ]);
    expect((await setAll('grace', true)).statusCode).toBe(404);
  });
});
