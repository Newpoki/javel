import {
  createGroceryListBodySchema,
  productLabelKey,
  renameGroceryListBodySchema,
  saveGroceryProductsBodySchema,
  setAllProductsCheckedBodySchema,
  setProductCheckedBodySchema,
  type GroceryListDetail,
} from '@javel/groceries-utils';
import { http, HttpResponse } from 'msw';

export type GroceryMocksOptions = {
  /** Lists the mocked API starts with, newest first. */
  lists?: GroceryListDetail[];
  pageSize?: number;
};

const notFound = () => HttpResponse.json({ code: 'GROCERY_LIST_NOT_FOUND' }, { status: 404 });

/**
 * Mocks of the grocery list API, for tests only (MSW `setupServer`). Data
 * lives in `lists`, which tests can read to check what was saved.
 */
export function createGroceryMocks({
  lists: initial = [],
  pageSize = 20,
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
        items: lists.slice(start, end).map(({ id, name, products }) => ({
          id,
          name,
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
      const list = { id: nextId('list'), name: body.data.name, products: [] };
      lists.unshift(list);
      return HttpResponse.json(
        { id: list.id, name: list.name, productCount: 0, checkedCount: 0 },
        { status: 201 },
      );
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
        } else {
          Object.assign(product, { inList: false, checked: false });
        }
      }
      for (const label of wanted.values()) {
        const checked = check.has(productLabelKey(label));
        list.products.push({ id: nextId('product'), label, inList: true, checked });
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
  ];

  return { handlers, lists };
}

/** A grocery list for tests. */
export function mockGroceryList(overrides: Partial<GroceryListDetail> = {}): GroceryListDetail {
  return { id: 'list-1', name: 'Weekend', products: [], ...overrides };
}
