import {
  NO_PRODUCT_DETAILS,
  productLabelKey,
  type GroceryListDetail,
  type GroceryProduct,
  type GroceryProductDetails,
} from '@javel/groceries-utils';

import { encodeCursor } from './cursor.ts';
import { planProductSave } from './plan-product-save.ts';
import type { GroceryRepository } from './repository.ts';

type StoredList = { id: string; name: string; ownerId: string; createdAt: Date };
type StoredProduct = GroceryProductDetails & {
  id: string;
  groceryListId: string;
  label: string;
  inList: boolean;
  checkedAt: Date | null;
  addedAt: Date;
};

export type InMemoryGroceryRepositoryOptions = {
  /** Clock, so tests can control creation times; defaults to the real one. */
  now?: () => Date;
};

/** Grocery lists kept in memory, for tests; behaves like the Prisma repository. */
export function createInMemoryGroceryRepository({
  now = () => new Date(),
}: InMemoryGroceryRepositoryOptions = {}): GroceryRepository {
  const lists: StoredList[] = [];
  const products: StoredProduct[] = [];
  let sequence = 0;
  const nextId = (prefix: string) => `${prefix}-${String(++sequence).padStart(6, '0')}`;

  const findList = (userId: string, groceryListId: string) =>
    lists.find((list) => list.id === groceryListId && list.ownerId === userId);

  const toProduct = (product: StoredProduct): GroceryProduct => ({
    id: product.id,
    label: product.label,
    quantity: product.quantity,
    unit: product.unit,
    notes: product.notes,
    price: product.price,
    inList: product.inList,
    checked: product.checkedAt !== null,
  });

  const detail = (list: StoredList): GroceryListDetail => ({
    id: list.id,
    name: list.name,
    products: products
      .filter((product) => product.groceryListId === list.id)
      .toSorted((a, b) => a.addedAt.getTime() - b.addedAt.getTime() || a.id.localeCompare(b.id))
      .map(toProduct),
  });

  const newestFirst = (a: StoredList, b: StoredList) =>
    b.createdAt.getTime() - a.createdAt.getTime() || b.id.localeCompare(a.id);

  return {
    async listGroceryLists(userId, { cursor, limit }) {
      const visible = lists
        .filter((list) => list.ownerId === userId)
        .toSorted(newestFirst)
        .filter(
          (list) =>
            cursor === undefined ||
            list.createdAt < cursor.createdAt ||
            (list.createdAt.getTime() === cursor.createdAt.getTime() && list.id < cursor.id),
        );
      const page = visible.slice(0, limit);
      const last = page.at(-1);
      return {
        items: page.map((list) => {
          const inList = products.filter(
            (product) => product.groceryListId === list.id && product.inList,
          );
          return {
            id: list.id,
            name: list.name,
            productCount: inList.length,
            checkedCount: inList.filter((product) => product.checkedAt !== null).length,
          };
        }),
        nextCursor: visible.length > limit && last !== undefined ? encodeCursor(last) : null,
      };
    },

    async createGroceryList(userId, name) {
      const list = { id: nextId('list'), name, ownerId: userId, createdAt: now() };
      lists.push(list);
      return { id: list.id, name: list.name, productCount: 0, checkedCount: 0 };
    },

    async getGroceryList(userId, groceryListId) {
      const list = findList(userId, groceryListId);
      return list === undefined ? null : detail(list);
    },

    async renameGroceryList(userId, groceryListId, name) {
      const list = findList(userId, groceryListId);
      if (list === undefined) {
        return null;
      }
      list.name = name;
      return detail(list);
    },

    async deleteGroceryList(userId, groceryListId) {
      const list = findList(userId, groceryListId);
      if (list === undefined) {
        return false;
      }
      lists.splice(lists.indexOf(list), 1);
      const kept = products.filter((product) => product.groceryListId !== list.id);
      products.splice(0, products.length, ...kept);
      return true;
    },

    async saveProducts(userId, groceryListId, selection) {
      const list = findList(userId, groceryListId);
      if (list === undefined) {
        return null;
      }
      const stored = products.filter((product) => product.groceryListId === list.id);
      const plan = planProductSave(stored, selection);
      const start = now().getTime();

      for (const { id, position } of plan.restore) {
        const product = stored.find((candidate) => candidate.id === id);
        if (product !== undefined) {
          Object.assign(product, {
            inList: true,
            checkedAt: null,
            addedAt: new Date(start + position),
          });
        }
      }
      for (const { label, position, checked } of plan.create) {
        products.push({
          id: nextId('product'),
          groceryListId: list.id,
          label,
          ...NO_PRODUCT_DETAILS,
          inList: true,
          checkedAt: checked ? new Date(start) : null,
          addedAt: new Date(start + position),
        });
      }
      for (const product of stored) {
        if (plan.check.includes(product.id)) {
          product.checkedAt = new Date(start);
        }
        if (plan.remove.includes(product.id)) {
          Object.assign(product, { inList: false, checkedAt: null });
        }
      }
      return detail(list);
    },

    async deleteProduct(userId, groceryListId, productId) {
      const list = findList(userId, groceryListId);
      const index = products.findIndex(
        (product) => product.id === productId && product.groceryListId === list?.id,
      );
      if (index === -1) {
        return false;
      }
      products.splice(index, 1);
      return true;
    },

    async updateProduct(userId, groceryListId, productId, changes) {
      const list = findList(userId, groceryListId);
      const siblings = products.filter((product) => product.groceryListId === list?.id);
      const product = siblings.find(({ id, inList }) => id === productId && inList);
      if (product === undefined) {
        return null;
      }
      const key = productLabelKey(changes.label);
      if (siblings.some((other) => other !== product && productLabelKey(other.label) === key)) {
        return 'LABEL_TAKEN';
      }
      return toProduct(Object.assign(product, changes));
    },

    async setProductChecked(userId, groceryListId, productId, checked) {
      const list = findList(userId, groceryListId);
      const product = products.find(
        (candidate) =>
          candidate.id === productId && candidate.groceryListId === list?.id && candidate.inList,
      );
      if (product === undefined) {
        return null;
      }
      product.checkedAt = checked ? now() : null;
      return toProduct(product);
    },

    async setAllProductsChecked(userId, groceryListId, checked) {
      const list = findList(userId, groceryListId);
      if (list === undefined) {
        return null;
      }
      const checkedAt = now();
      for (const product of products) {
        if (
          product.groceryListId === list.id &&
          product.inList &&
          (product.checkedAt !== null) !== checked
        ) {
          product.checkedAt = checked ? checkedAt : null;
        }
      }
      return detail(list);
    },
  };
}
