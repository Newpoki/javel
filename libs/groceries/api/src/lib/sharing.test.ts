import type { Authenticate } from '@javel/auth-api';
import type { GroceryListDetail, GroceryListPage } from '@javel/groceries-utils';
import Fastify, { type FastifyInstance } from 'fastify';

import { groceryRoutes } from './grocery-routes.ts';
import { createInMemoryGroceryRepository } from './in-memory-repository.ts';

const ada = { id: 'ada', name: 'Ada Lovelace', image: 'https://example.com/ada.png' };
const grace = { id: 'grace', name: 'Grace Hopper', image: null };
const alan = { id: 'alan', name: 'Alan Turing', image: null };
const emailOf = (name: string) => `${name}@example.com`;

/** Tests sign requests in with an `x-user` header; `unverified` users prove no email. */
const authenticate: Authenticate = async ({ headers }) => {
  const user = headers['x-user'];
  return typeof user === 'string'
    ? { id: user, email: user === 'unverified' ? null : emailOf(user), isAdmin: false }
    : null;
};

let app: FastifyInstance;
let listId: string;

beforeEach(async () => {
  let clock = Date.parse('2026-12-18T10:00:00.000Z');
  const repository = createInMemoryGroceryRepository({
    now: () => new Date((clock += 1000)),
    users: [ada, grace, alan].map((user) => Object.assign({ email: emailOf(user.id) }, user)),
  });
  app = Fastify();
  await app.register(groceryRoutes, { repository, authenticate });
  listId = (await call('ada', 'POST', '', { name: 'Weekend' })).json<{ id: string }>().id;
});

afterEach(async () => {
  await app.close();
});

async function call(
  user: string,
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  path: string,
  payload?: object,
) {
  return app.inject({
    method,
    url: `/api/grocery-lists${path}`,
    headers: { 'x-user': user },
    ...(payload === undefined ? {} : { payload }),
  });
}

const share = (...emails: string[]) => call('ada', 'POST', `/${listId}/shares`, { emails });
const listOf = async (user: string) =>
  (await call(user, 'GET', `/${listId}`)).json<GroceryListDetail>();

async function addMilk(user: string) {
  const response = await call(user, 'PUT', `/${listId}/products`, { labels: ['Milk'] });
  const [milk] = response.json<GroceryListDetail>().products;
  if (milk === undefined) {
    throw new Error('Milk was not saved.');
  }
  return milk;
}

const milkDetails = { label: 'Milk', quantity: 1, unit: 'l', notes: null, price: null };

describe('sharing a grocery list', () => {
  it('gives access to the list to those who sign in with the email', async () => {
    const response = await share(' Grace@Example.com ', 'grace@example.com', 'new@example.com');

    expect(response.json()).toMatchObject({
      role: 'owner',
      shared: true,
      members: [
        { email: 'grace@example.com', person: grace },
        { email: 'new@example.com', person: null },
      ],
    });
    expect((await call('grace', 'GET', '')).json<GroceryListPage>().items).toEqual([
      {
        id: listId,
        name: 'Weekend',
        productCount: 0,
        checkedCount: 0,
        role: 'guest',
        shared: true,
      },
    ]);
    expect((await call('new', 'GET', `/${listId}`)).statusCode).toBe(200);
  });

  it('tells a guest neither the emails nor who has not signed in yet', async () => {
    await share('grace@example.com', 'alan@example.com', 'secret@example.com');

    const response = await call('grace', 'GET', `/${listId}`);

    expect(response.json()).toMatchObject({ role: 'guest', shared: true, owner: ada });
    expect(
      response.json<GroceryListDetail>().members.map(({ email, person }) => [email, person]),
    ).toEqual([
      [null, grace],
      [null, alan],
    ]);
    expect(response.body).not.toContain('@example.com');
  });

  it('gives no access without the email, or when it is not verified', async () => {
    await share('grace@example.com', 'unverified@example.com');

    for (const user of ['alan', 'unverified']) {
      expect((await call(user, 'GET', `/${listId}`)).statusCode).toBe(404);
      expect((await call(user, 'GET', '')).json()).toEqual({ items: [], nextCursor: null });
      expect((await call(user, 'DELETE', `/${listId}/membership`)).statusCode).toBe(404);
    }
  });

  it('lets a guest add, check and uncheck products, telling who added them', async () => {
    await share('grace@example.com');

    const milk = await addMilk('grace');
    const path = `/${listId}/products`;
    const check = await call('grace', 'PATCH', `${path}/${milk.id}`, { checked: true });
    const uncheckAll = await call('grace', 'PATCH', path, { checked: false });

    expect(milk.addedBy).toEqual(grace);
    expect(check.json()).toMatchObject({ checked: true });
    expect(uncheckAll.statusCode).toBe(200);
    expect((await listOf('ada')).products).toMatchObject([
      { label: 'Milk', checked: false, addedBy: grace },
    ]);
    // Unchecking a product does not change who added it.
    await call('ada', 'PUT', path, { labels: ['Milk'], check: ['Milk'] });
    await call('ada', 'PUT', path, { labels: ['Milk'], uncheck: ['Milk'] });
    expect((await listOf('ada')).products[0]?.addedBy).toEqual(grace);
  });

  it('keeps everything else for the owner', async () => {
    const shared = (await share('grace@example.com')).json<GroceryListDetail>();
    const milk = await addMilk('grace');
    const product = `/${listId}/products/${milk.id}`;

    const refused = [
      await call('grace', 'PATCH', `/${listId}`, { name: 'Mine' }),
      await call('grace', 'DELETE', `/${listId}`),
      await call('grace', 'PUT', product, milkDetails),
      await call('grace', 'DELETE', product),
      await call('grace', 'POST', `/${listId}/shares`, { emails: ['alan@example.com'] }),
      await call('grace', 'DELETE', `/${listId}/shares/${shared.members[0]?.id ?? ''}`),
    ];

    expect(refused.map(({ statusCode }) => statusCode)).toEqual([404, 404, 404, 404, 404, 404]);
    expect(await listOf('ada')).toMatchObject({
      name: 'Weekend',
      members: [{ email: 'grace@example.com' }],
      products: [{ label: 'Milk', quantity: null }],
    });
    expect((await call('ada', 'PUT', product, milkDetails)).statusCode).toBe(200);
    expect((await call('ada', 'DELETE', product)).statusCode).toBe(204);
  });

  it('refuses invalid emails, the one of the owner and too many people', async () => {
    const many = Array.from({ length: 19 }, (_, index) => `user${String(index)}@example.com`);

    expect((await share('nope')).statusCode).toBe(400);
    expect((await share()).statusCode).toBe(400);
    expect((await share('ada@example.com')).json()).toEqual({ code: 'OWN_EMAIL' });
    expect((await share(...many)).statusCode).toBe(200);
    expect((await share('a@example.com', 'b@example.com')).json()).toEqual({
      code: 'TOO_MANY_MEMBERS',
    });
    // Those already there do not count twice.
    expect((await share('user0@example.com', 'a@example.com')).statusCode).toBe(200);
  });

  it('lets the owner remove somebody', async () => {
    const [member] = (await share('grace@example.com')).json<GroceryListDetail>().members;

    const removed = await call('ada', 'DELETE', `/${listId}/shares/${member?.id ?? ''}`);
    const again = await call('ada', 'DELETE', `/${listId}/shares/${member?.id ?? ''}`);

    expect(removed.json()).toMatchObject({ shared: false, members: [] });
    expect(again.json()).toEqual({ code: 'SHARE_NOT_FOUND' });
    expect((await call('grace', 'GET', `/${listId}`)).statusCode).toBe(404);
  });

  it('lets a guest leave, but not the owner', async () => {
    await share('grace@example.com', 'alan@example.com');

    expect((await call('ada', 'DELETE', `/${listId}/membership`)).statusCode).toBe(404);
    expect((await call('grace', 'DELETE', `/${listId}/membership`)).statusCode).toBe(204);
    expect((await call('grace', 'GET', `/${listId}`)).statusCode).toBe(404);
    expect((await call('alan', 'GET', `/${listId}`)).statusCode).toBe(200);
  });

  it('pages own and shared lists together, newest first', async () => {
    await share('grace@example.com');
    await call('grace', 'POST', '', { name: 'Party' });

    const first = (await call('grace', 'GET', '?limit=1')).json<GroceryListPage>();
    const second = (
      await call('grace', 'GET', `?limit=1&cursor=${first.nextCursor ?? ''}`)
    ).json<GroceryListPage>();

    expect(first.items).toMatchObject([{ name: 'Party', role: 'owner', shared: false }]);
    expect(second).toMatchObject({ items: [{ name: 'Weekend', role: 'guest' }], nextCursor: null });
  });
});
