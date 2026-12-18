import {
  productLabelKey,
  type GroceryListDetail,
  type GroceryProduct,
} from '@javel/groceries-utils';
import type { PrismaClient } from '@javel/shared-db';

import { encodeCursor } from './cursor.ts';
import { planProductSave } from './plan-product-save.ts';
import type { GroceryRepository } from './repository.ts';

/**
 * Lists a user can access. Only their own for now: sharing lists will widen
 * this filter, and every query goes through it.
 */
function accessibleBy(userId: string) {
  return { ownerId: userId };
}

const productSelect = {
  id: true,
  label: true,
  quantity: true,
  unit: true,
  notes: true,
  price: true,
  inList: true,
  checkedAt: true,
} as const;
const productOrder = [{ addedAt: 'asc' }, { id: 'asc' }] as const;

/** The decimal numbers of Prisma, reduced to what is read of them. */
type DecimalNumber = { toNumber: () => number };

function toProduct(product: {
  id: string;
  label: string;
  quantity: DecimalNumber | null;
  unit: string | null;
  notes: string | null;
  price: DecimalNumber | null;
  inList: boolean;
  checkedAt: Date | null;
}): GroceryProduct {
  return {
    id: product.id,
    label: product.label,
    quantity: product.quantity?.toNumber() ?? null,
    unit: product.unit,
    notes: product.notes,
    price: product.price?.toNumber() ?? null,
    inList: product.inList,
    checked: product.checkedAt !== null,
  };
}

/** Grocery lists stored in PostgreSQL through Prisma. */
export function createPrismaGroceryRepository(prisma: PrismaClient): GroceryRepository {
  const detail = async (
    userId: string,
    groceryListId: string,
  ): Promise<GroceryListDetail | null> => {
    const list = await prisma.groceryList.findFirst({
      where: { id: groceryListId, ...accessibleBy(userId) },
      select: {
        id: true,
        name: true,
        products: { select: productSelect, orderBy: [...productOrder] },
      },
    });
    return list === null ? null : { ...list, products: list.products.map(toProduct) };
  };

  return {
    async listGroceryLists(userId, { cursor, limit }) {
      const lists = await prisma.groceryList.findMany({
        where: {
          ...accessibleBy(userId),
          ...(cursor === undefined
            ? {}
            : {
                OR: [
                  { createdAt: { lt: cursor.createdAt } },
                  { createdAt: cursor.createdAt, id: { lt: cursor.id } },
                ],
              }),
        },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: limit + 1,
        select: {
          id: true,
          name: true,
          createdAt: true,
          _count: { select: { products: { where: { inList: true } } } },
        },
      });
      const page = lists.slice(0, limit);
      const last = page.at(-1);
      // A relation is counted once per select: the checked products need their own query.
      const checked = await prisma.groceryProduct.groupBy({
        by: ['groceryListId'],
        where: {
          groceryListId: { in: page.map((list) => list.id) },
          inList: true,
          checkedAt: { not: null },
        },
        // oxlint-disable-next-line no-underscore-dangle -- name given by Prisma.
        _count: { _all: true },
      });
      const checkedCounts = new Map(
        // oxlint-disable-next-line no-underscore-dangle -- name given by Prisma.
        checked.map((group) => [group.groceryListId, group._count._all]),
      );
      return {
        items: page.map((list) => ({
          id: list.id,
          name: list.name,
          // oxlint-disable-next-line no-underscore-dangle -- name given by Prisma.
          productCount: list._count.products,
          checkedCount: checkedCounts.get(list.id) ?? 0,
        })),
        nextCursor: lists.length > limit && last !== undefined ? encodeCursor(last) : null,
      };
    },

    async createGroceryList(userId, name) {
      const list = await prisma.groceryList.create({
        data: { name, ownerId: userId },
        select: { id: true, name: true },
      });
      return { ...list, productCount: 0, checkedCount: 0 };
    },

    getGroceryList: detail,

    async renameGroceryList(userId, groceryListId, name) {
      const { count } = await prisma.groceryList.updateMany({
        where: { id: groceryListId, ...accessibleBy(userId) },
        data: { name },
      });
      return count === 0 ? null : detail(userId, groceryListId);
    },

    async deleteGroceryList(userId, groceryListId) {
      // Products go with the list (cascade).
      const { count } = await prisma.groceryList.deleteMany({
        where: { id: groceryListId, ...accessibleBy(userId) },
      });
      return count > 0;
    },

    async saveProducts(userId, groceryListId, selection) {
      const saved = await prisma.$transaction(async (tx) => {
        const list = await tx.groceryList.findFirst({
          where: { id: groceryListId, ...accessibleBy(userId) },
          select: { id: true, products: { select: productSelect } },
        });
        if (list === null) {
          return false;
        }
        const plan = planProductSave(list.products, selection);
        const start = Date.now();

        for (const { id, position } of plan.restore) {
          await tx.groceryProduct.update({
            where: { id },
            data: { inList: true, checkedAt: null, addedAt: new Date(start + position) },
          });
        }
        await tx.groceryProduct.createMany({
          data: plan.create.map(({ label, position, checked }) => ({
            groceryListId: list.id,
            label,
            checkedAt: checked ? new Date(start) : null,
            addedAt: new Date(start + position),
          })),
        });
        await tx.groceryProduct.updateMany({
          where: { id: { in: plan.check } },
          data: { checkedAt: new Date(start) },
        });
        await tx.groceryProduct.updateMany({
          where: { id: { in: plan.remove } },
          data: { inList: false, checkedAt: null },
        });
        return true;
      });
      return saved ? detail(userId, groceryListId) : null;
    },

    async deleteProduct(userId, groceryListId, productId) {
      const { count } = await prisma.groceryProduct.deleteMany({
        where: { id: productId, groceryListId, groceryList: accessibleBy(userId) },
      });
      return count > 0;
    },

    async updateProduct(userId, groceryListId, productId, changes) {
      return prisma.$transaction(async (tx) => {
        const siblings = await tx.groceryProduct.findMany({
          where: { groceryListId, groceryList: accessibleBy(userId) },
          select: { id: true, label: true, inList: true },
        });
        if (!siblings.some(({ id, inList }) => id === productId && inList)) {
          return null;
        }
        const key = productLabelKey(changes.label);
        if (siblings.some(({ id, label }) => id !== productId && productLabelKey(label) === key)) {
          return 'LABEL_TAKEN';
        }
        const product = await tx.groceryProduct.update({
          where: { id: productId },
          data: changes,
          select: productSelect,
        });
        return toProduct(product);
      });
    },

    async setProductChecked(userId, groceryListId, productId, checked) {
      const where = {
        id: productId,
        groceryListId,
        inList: true,
        groceryList: accessibleBy(userId),
      };
      const { count } = await prisma.groceryProduct.updateMany({
        where,
        data: { checkedAt: checked ? new Date() : null },
      });
      if (count === 0) {
        return null;
      }
      const product = await prisma.groceryProduct.findFirst({ where, select: productSelect });
      return product === null ? null : toProduct(product);
    },

    async setAllProductsChecked(userId, groceryListId, checked) {
      const list = await prisma.groceryList.findFirst({
        where: { id: groceryListId, ...accessibleBy(userId) },
        select: { id: true },
      });
      if (list === null) {
        return null;
      }
      await prisma.groceryProduct.updateMany({
        where: { groceryListId: list.id, inList: true, checkedAt: checked ? null : { not: null } },
        data: { checkedAt: checked ? new Date() : null },
      });
      return detail(userId, groceryListId);
    },
  };
}
