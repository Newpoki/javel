import {
  NO_PRODUCT_DETAILS,
  productLabelKey,
  type GroceryListDetail,
  type GroceryPerson,
  type GroceryProduct,
  type GroceryProductDetails,
} from '@javel/groceries-utils';
import { encodeCursor } from '@javel/shared-api';
import { presentSharing, roleOf, SHARE_MAX_MEMBERS } from '@javel/shared-utils/sharing';

import { listsAfter, orderLists, placeLists } from './list-order.ts';
import { planProductSave } from './plan-product-save.ts';
import type { GroceryRepository, GroceryUser } from './repository.ts';

type StoredList = {
  id: string;
  name: string;
  ownerId: string;
  createdAt: Date;
  shares: { id: string; email: string }[];
};
type StoredProduct = GroceryProductDetails & {
  id: string;
  groceryListId: string;
  label: string;
  inList: boolean;
  checkedAt: Date | null;
  addedAt: Date;
  addedById: string;
};

export type InMemoryGroceryRepositoryOptions = {
  /** Clock, so tests can control creation times; defaults to the real one. */
  now?: () => Date;
  /** The users known to the application, with their verified email. */
  users?: readonly (GroceryPerson & { email: string })[];
};

/** Grocery lists kept in memory, for tests; behaves like the Prisma repository. */
export function createInMemoryGroceryRepository({
  now = () => new Date(),
  users = [],
}: InMemoryGroceryRepositoryOptions = {}): GroceryRepository {
  const lists: StoredList[] = [];
  const products: StoredProduct[] = [];
  let sequence = 0;
  const nextId = (prefix: string) => `${prefix}-${String(++sequence).padStart(6, '0')}`;

  const canAccess = ({ id, email }: GroceryUser, list: StoredList) =>
    list.ownerId === id || list.shares.some((share) => share.email === email);
  const findList = (user: GroceryUser, groceryListId: string) =>
    lists.find((list) => list.id === groceryListId && canAccess(user, list));
  const findOwnList = (user: GroceryUser, groceryListId: string) =>
    lists.find((list) => list.id === groceryListId && list.ownerId === user.id);

  const personOf = (userId: string): GroceryPerson => {
    const user = users.find(({ id }) => id === userId);
    return { id: userId, name: user?.name ?? userId, image: user?.image ?? null };
  };

  const toProduct = (product: StoredProduct): GroceryProduct => ({
    id: product.id,
    label: product.label,
    quantity: product.quantity,
    unit: product.unit,
    notes: product.notes,
    price: product.price,
    inList: product.inList,
    checked: product.checkedAt !== null,
    addedBy: personOf(product.addedById),
  });

  const detail = (user: GroceryUser, list: StoredList): GroceryListDetail => ({
    id: list.id,
    name: list.name,
    owner: personOf(list.ownerId),
    ...presentSharing({ user, ownerId: list.ownerId, shares: list.shares, people: users }),
    products: products
      .filter((product) => product.groceryListId === list.id)
      .toSorted((a, b) => a.addedAt.getTime() - b.addedAt.getTime() || a.id.localeCompare(b.id))
      .map(toProduct),
  });

  /** The lists that each user placed, in their order, by user id. */
  const orders = new Map<string, readonly string[]>();
  const orderedLists = (user: GroceryUser) => {
    const order = orders.get(user.id) ?? [];
    return orderLists(
      lists
        .filter((list) => canAccess(user, list))
        .map((list) => ({
          list,
          id: list.id,
          createdAt: list.createdAt,
          position: order.includes(list.id) ? order.indexOf(list.id) : null,
        })),
    );
  };

  return {
    async listGroceryLists(user, { cursor, limit }) {
      const ordered = orderedLists(user);
      const visible = (cursor === undefined ? ordered : listsAfter(ordered, cursor)).map(
        ({ list }) => list,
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
            role: roleOf(user, list.ownerId),
            shared: list.shares.length > 0,
          };
        }),
        nextCursor:
          visible.length > limit && last !== undefined
            ? encodeCursor({ date: last.createdAt, id: last.id })
            : null,
      };
    },

    async reorderGroceryLists(user, groceryListIds) {
      orders.set(user.id, placeLists(orderedLists(user), groceryListIds));
    },

    async createGroceryList(user, name) {
      const list = { id: nextId('list'), name, ownerId: user.id, createdAt: now(), shares: [] };
      lists.push(list);
      return {
        id: list.id,
        name: list.name,
        productCount: 0,
        checkedCount: 0,
        role: 'owner',
        shared: false,
      };
    },

    async getGroceryList(user, groceryListId) {
      const list = findList(user, groceryListId);
      return list === undefined ? null : detail(user, list);
    },

    async renameGroceryList(user, groceryListId, name) {
      const list = findOwnList(user, groceryListId);
      if (list === undefined) {
        return null;
      }
      list.name = name;
      return detail(user, list);
    },

    async deleteGroceryList(user, groceryListId) {
      const list = findOwnList(user, groceryListId);
      if (list === undefined) {
        return false;
      }
      lists.splice(lists.indexOf(list), 1);
      const kept = products.filter((product) => product.groceryListId !== list.id);
      products.splice(0, products.length, ...kept);
      return true;
    },

    async saveProducts(user, groceryListId, selection) {
      const list = findList(user, groceryListId);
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
            ...(product.inList ? {} : { addedById: user.id }),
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
          addedById: user.id,
        });
      }
      for (const product of stored) {
        if (plan.check.includes(product.id)) {
          product.checkedAt = new Date(start);
        }
      }
      return detail(user, list);
    },

    async deleteProduct(user, groceryListId, productId) {
      const list = findOwnList(user, groceryListId);
      const index = products.findIndex(
        (product) => product.id === productId && product.groceryListId === list?.id,
      );
      if (index === -1) {
        return false;
      }
      products.splice(index, 1);
      return true;
    },

    async updateProduct(user, groceryListId, productId, changes) {
      const list = findOwnList(user, groceryListId);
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

    async setProductChecked(user, groceryListId, productId, checked) {
      const list = findList(user, groceryListId);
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

    async setAllProductsChecked(user, groceryListId, checked) {
      const list = findList(user, groceryListId);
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
      return detail(user, list);
    },

    async shareGroceryList(user, groceryListId, emails) {
      const list = findOwnList(user, groceryListId);
      if (list === undefined) {
        return null;
      }
      if (user.email !== null && emails.includes(user.email)) {
        return 'OWN_EMAIL';
      }
      const added = [...new Set(emails)].filter(
        (email) => !list.shares.some((share) => share.email === email),
      );
      if (list.shares.length + added.length > SHARE_MAX_MEMBERS) {
        return 'TOO_MANY_MEMBERS';
      }
      list.shares.push(...added.map((email) => ({ id: nextId('share'), email })));
      return detail(user, list);
    },

    async removeShare(user, groceryListId, shareId) {
      const list = findOwnList(user, groceryListId);
      const index = list?.shares.findIndex(({ id }) => id === shareId) ?? -1;
      if (list === undefined || index === -1) {
        return null;
      }
      list.shares.splice(index, 1);
      return detail(user, list);
    },

    async leaveGroceryList({ email }, groceryListId) {
      const list = lists.find(({ id }) => id === groceryListId);
      const index = list?.shares.findIndex((share) => share.email === email) ?? -1;
      if (list === undefined || index === -1) {
        return false;
      }
      list.shares.splice(index, 1);
      return true;
    },

    async getAudience(groceryListId) {
      const list = lists.find(({ id }) => id === groceryListId);
      return list === undefined
        ? null
        : { ownerId: list.ownerId, emails: list.shares.map(({ email }) => email) };
    },
  };
}
