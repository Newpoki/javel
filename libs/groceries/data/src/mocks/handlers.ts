import {
  createGroceryListBodySchema,
  groceryListOrderBodySchema,
  NO_PRODUCT_DETAILS,
  productLabelKey,
  renameGroceryListBodySchema,
  saveGroceryProductsBodySchema,
  setAllProductsCheckedBodySchema,
  setProductCheckedBodySchema,
  updateGroceryProductBodySchema,
  type GroceryListDetail,
  type GroceryPerson,
  type GroceryProduct,
} from '@javel/groceries-utils';
import { sortByIds } from '@javel/shared-utils/order';
import { shareBodySchema } from '@javel/shared-utils/sharing';
import { http, HttpResponse } from 'msw';

export type GroceryMocksOptions = {
  /** Lists the mocked API starts with, newest first. */
  lists?: GroceryListDetail[];
  pageSize?: number;
  /** Users whose email is known to the application; others are invited only. */
  accounts?: Record<string, GroceryPerson>;
};

const notFound = () => HttpResponse.json({ code: 'GROCERY_LIST_NOT_FOUND' }, { status: 404 });

/**
 * Mocks of the grocery list API, for tests only (MSW `setupServer`). Data
 * lives in `lists`, which tests can read to check what was saved.
 */
export function createGroceryMocks({
  lists: initial = [],
  pageSize = 20,
  accounts = {},
}: GroceryMocksOptions = {}) {
  const lists = structuredClone(initial);
  let sequence = 0;
  const nextId = (prefix: string) => `${prefix}-mock-${++sequence}`;
  const find = (id: unknown) => lists.find((list) => list.id === id);

  const handlers = [
    http.get('/api/grocery-lists', ({ request }) => {
      const cursor = new URL(request.url).searchParams.get('cursor');
      const start = cursor === null ? 0 : Number(cursor);
      const end = start + pageSize;
      return HttpResponse.json({
        items: lists.slice(start, end).map(({ id, name, products, role, shared }) => ({
          id,
          name,
          role,
          shared,
          productCount: products.filter((product) => product.inList).length,
          checkedCount: products.filter((product) => product.inList && product.checked).length,
        })),
        nextCursor: end < lists.length ? String(end) : null,
      });
    }),

    http.post('/api/grocery-lists', async ({ request }) => {
      const body = createGroceryListBodySchema.safeParse(await request.json());
      if (!body.success) {
        return HttpResponse.json({ code: 'VALIDATION' }, { status: 400 });
      }
      const list = mockGroceryList({ id: nextId('list'), name: body.data.name });
      lists.unshift(list);
      return HttpResponse.json(
        {
          id: list.id,
          name: list.name,
          productCount: 0,
          checkedCount: 0,
          role: list.role,
          shared: list.shared,
        },
        { status: 201 },
      );
    }),

    http.put('/api/grocery-lists/order', async ({ request }) => {
      const { groceryListIds } = groceryListOrderBodySchema.parse(await request.json());
      lists.splice(0, lists.length, ...sortByIds(lists, groceryListIds));
      return new HttpResponse(null, { status: 204 });
    }),

    http.get('/api/grocery-lists/:groceryListId', ({ params }) => {
      const list = find(params['groceryListId']);
      return list === undefined ? notFound() : HttpResponse.json(list);
    }),

    http.patch('/api/grocery-lists/:groceryListId', async ({ params, request }) => {
      const list = find(params['groceryListId']);
      const body = renameGroceryListBodySchema.safeParse(await request.json());
      if (list === undefined || !body.success) {
        return notFound();
      }
      list.name = body.data.name;
      return HttpResponse.json(list);
    }),

    http.delete('/api/grocery-lists/:groceryListId', ({ params }) => {
      const list = find(params['groceryListId']);
      if (list === undefined) {
        return notFound();
      }
      lists.splice(lists.indexOf(list), 1);
      return new HttpResponse(null, { status: 204 });
    }),

    http.patch('/api/grocery-lists/:groceryListId/products', async ({ params, request }) => {
      const list = find(params['groceryListId']);
      const body = setAllProductsCheckedBodySchema.safeParse(await request.json());
      if (list === undefined || !body.success) {
        return notFound();
      }
      for (const product of list.products) {
        product.checked = product.inList && body.data.checked;
      }
      return HttpResponse.json(list);
    }),

    http.put('/api/grocery-lists/:groceryListId/products', async ({ params, request }) => {
      const list = find(params['groceryListId']);
      const body = saveGroceryProductsBodySchema.safeParse(await request.json());
      if (list === undefined || !body.success) {
        return notFound();
      }
      const wanted = new Map(body.data.labels.map((label) => [productLabelKey(label), label]));
      const check = new Set(body.data.check.map(productLabelKey));
      const uncheck = new Set(body.data.uncheck.map(productLabelKey));
      for (const product of list.products) {
        const key = productLabelKey(product.label);
        if (wanted.has(key)) {
          product.checked =
            check.has(key) || (product.inList && product.checked && !uncheck.has(key));
          product.inList = true;
          wanted.delete(key);
        }
      }
      for (const label of wanted.values()) {
        const checked = check.has(productLabelKey(label));
        list.products.push(mockGroceryProduct({ id: nextId('product'), label, checked }));
      }
      return HttpResponse.json(list);
    }),

    http.delete('/api/grocery-lists/:groceryListId/products/:productId', ({ params }) => {
      const products = find(params['groceryListId'])?.products;
      const index = products?.findIndex((product) => product.id === params['productId']) ?? -1;
      if (products === undefined || index === -1) {
        return HttpResponse.json({ code: 'PRODUCT_NOT_FOUND' }, { status: 404 });
      }
      products.splice(index, 1);
      return new HttpResponse(null, { status: 204 });
    }),

    http.put(
      '/api/grocery-lists/:groceryListId/products/:productId',
      async ({ params, request }) => {
        const products = find(params['groceryListId'])?.products ?? [];
        const product = products.find(({ id }) => id === params['productId']);
        const body = updateGroceryProductBodySchema.safeParse(await request.json());
        if (product === undefined || !body.success) {
          return HttpResponse.json({ code: 'PRODUCT_NOT_FOUND' }, { status: 404 });
        }
        const key = productLabelKey(body.data.label);
        if (products.some((other) => other !== product && productLabelKey(other.label) === key)) {
          return HttpResponse.json({ code: 'PRODUCT_LABEL_TAKEN' }, { status: 409 });
        }
        return HttpResponse.json(Object.assign(product, body.data));
      },
    ),

    http.patch(
      '/api/grocery-lists/:groceryListId/products/:productId',
      async ({ params, request }) => {
        const product = find(params['groceryListId'])?.products.find(
          (candidate) => candidate.id === params['productId'] && candidate.inList,
        );
        const body = setProductCheckedBodySchema.safeParse(await request.json());
        if (product === undefined || !body.success) {
          return HttpResponse.json({ code: 'PRODUCT_NOT_FOUND' }, { status: 404 });
        }
        product.checked = body.data.checked;
        return HttpResponse.json(product);
      },
    ),

    http.post('/api/grocery-lists/:groceryListId/shares', async ({ params, request }) => {
      const list = find(params['groceryListId']);
      const body = shareBodySchema.safeParse(await request.json());
      if (list === undefined || !body.success) {
        return notFound();
      }
      for (const email of body.data.emails) {
        if (!list.members.some((member) => member.email === email)) {
          list.members.push({ id: nextId('share'), email, person: accounts[email] ?? null });
        }
      }
      list.shared = true;
      return HttpResponse.json(list);
    }),

    http.delete('/api/grocery-lists/:groceryListId/shares/:shareId', ({ params }) => {
      const list = find(params['groceryListId']);
      const index = list?.members.findIndex(({ id }) => id === params['shareId']) ?? -1;
      if (list === undefined || index === -1) {
        return HttpResponse.json({ code: 'SHARE_NOT_FOUND' }, { status: 404 });
      }
      list.members.splice(index, 1);
      list.shared = list.members.length > 0;
      return HttpResponse.json(list);
    }),

    http.delete('/api/grocery-lists/:groceryListId/membership', ({ params }) => {
      const list = find(params['groceryListId']);
      if (list?.role !== 'guest') {
        return notFound();
      }
      lists.splice(lists.indexOf(list), 1);
      return new HttpResponse(null, { status: 204 });
    }),
  ];

  return { handlers, lists };
}

/** The signed-in user of the tests, as the people of a list see them. */
export const mockPerson: GroceryPerson = { id: 'mock-user', name: 'Ada Lovelace', image: null };

/** A grocery list for tests: the user's own, shared with nobody. */
export function mockGroceryList(overrides: Partial<GroceryListDetail> = {}): GroceryListDetail {
  return {
    id: 'list-1',
    name: 'Weekend',
    products: [],
    role: 'owner',
    shared: false,
    owner: mockPerson,
    members: [],
    ...overrides,
  };
}

/** A product for tests: in the list, still to buy, without details. */
export function mockGroceryProduct(overrides: Partial<GroceryProduct> = {}): GroceryProduct {
  return {
    id: 'milk',
    label: 'Milk',
    ...NO_PRODUCT_DETAILS,
    inList: true,
    checked: false,
    addedBy: mockPerson,
    ...overrides,
  };
}
