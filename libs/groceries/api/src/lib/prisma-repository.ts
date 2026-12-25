import {
  productLabelKey,
  type GroceryListDetail,
  type GroceryPerson,
  type GroceryProduct,
} from '@javel/groceries-utils';
import { encodeCursor } from '@javel/shared-api';
import type { PrismaClient } from '@javel/shared-db';
import { sortByIds } from '@javel/shared-utils/order';
import { presentSharing, roleOf, SHARE_MAX_MEMBERS } from '@javel/shared-utils/sharing';

import { listsAfter, orderLists, placeLists, type OrderedList } from './list-order.ts';
import { planProductSave } from './plan-product-save.ts';
import type { GroceryRepository, GroceryUser } from './repository.ts';

/** Lists a user can access: their own and those shared with their email. */
function accessibleBy({ id, email }: GroceryUser) {
  return {
    OR: [{ ownerId: id }, ...(email === null ? [] : [{ shares: { some: { email } } }])],
  };
}

/** Lists a user can manage. */
function ownedBy({ id }: GroceryUser) {
  return { ownerId: id };
}

const personSelect = { id: true, name: true, image: true } as const;

const productSelect = {
  id: true,
  label: true,
  quantity: true,
  unit: true,
  notes: true,
  price: true,
  inList: true,
  checkedAt: true,
  addedBy: { select: personSelect },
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
  addedBy: GroceryPerson | null;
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
    addedBy: product.addedBy,
  };
}

/** The lists of a user, in their order: few enough to be sorted here. */
async function orderedLists(
  database: Pick<PrismaClient, 'groceryList'>,
  user: GroceryUser,
): Promise<OrderedList[]> {
  const lists = await database.groceryList.findMany({
    where: accessibleBy(user),
    select: {
      id: true,
      createdAt: true,
      positions: { where: { userId: user.id }, select: { position: true } },
    },
  });
  return orderLists(
    lists.map(({ id, createdAt, positions }) => ({
      id,
      createdAt,
      position: positions[0]?.position ?? null,
    })),
  );
}

/** Grocery lists stored in PostgreSQL through Prisma. */
export function createPrismaGroceryRepository(prisma: PrismaClient): GroceryRepository {
  const detail = async (
    user: GroceryUser,
    groceryListId: string,
  ): Promise<GroceryListDetail | null> => {
    const list = await prisma.groceryList.findFirst({
      where: { id: groceryListId, ...accessibleBy(user) },
      select: {
        id: true,
        name: true,
        owner: { select: personSelect },
        products: { select: productSelect, orderBy: [...productOrder] },
        shares: {
          select: { id: true, email: true },
          orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        },
      },
    });
    if (list === null) {
      return null;
    }
    const { shares, products, ...rest } = list;
    const people = await prisma.user.findMany({
      where: { email: { in: shares.map(({ email }) => email) }, emailVerified: true },
      select: { ...personSelect, email: true },
    });
    return {
      ...rest,
      products: products.map(toProduct),
      ...presentSharing({ user, ownerId: list.owner.id, shares, people }),
    };
  };

  return {
    async listGroceryLists(user, { cursor, limit }) {
      const ordered = await orderedLists(prisma, user);
      const following = cursor === undefined ? ordered : listsAfter(ordered, cursor);
      const ids = following.slice(0, limit).map(({ id }) => id);
      const lists = await prisma.groceryList.findMany({
        where: { id: { in: ids } },
        select: {
          id: true,
          name: true,
          createdAt: true,
          ownerId: true,
          _count: { select: { products: { where: { inList: true } }, shares: true } },
        },
      });
      const page = sortByIds(lists, ids);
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
          role: roleOf(user, list.ownerId),
          // oxlint-disable-next-line no-underscore-dangle -- name given by Prisma.
          shared: list._count.shares > 0,
        })),
        nextCursor:
          following.length > limit && last !== undefined
            ? encodeCursor({ date: last.createdAt, id: last.id })
            : null,
      };
    },

    async reorderGroceryLists(user, groceryListIds) {
      await prisma.$transaction(async (database) => {
        const placed = placeLists(await orderedLists(database, user), groceryListIds);
        await database.groceryListPosition.deleteMany({ where: { userId: user.id } });
        await database.groceryListPosition.createMany({
          data: placed.map((groceryListId, position) => ({
            groceryListId,
            userId: user.id,
            position,
          })),
          // The same person may be saving from another device.
          skipDuplicates: true,
        });
      });
    },

    async createGroceryList(user, name) {
      const list = await prisma.groceryList.create({
        data: { name, ownerId: user.id },
        select: { id: true, name: true },
      });
      return { ...list, productCount: 0, checkedCount: 0, role: 'owner', shared: false };
    },

    getGroceryList: detail,

    async renameGroceryList(user, groceryListId, name) {
      const { count } = await prisma.groceryList.updateMany({
        where: { id: groceryListId, ...ownedBy(user) },
        data: { name },
      });
      return count === 0 ? null : detail(user, groceryListId);
    },

    async deleteGroceryList(user, groceryListId) {
      // Products go with the list (cascade).
      const { count } = await prisma.groceryList.deleteMany({
        where: { id: groceryListId, ...ownedBy(user) },
      });
      return count > 0;
    },

    async saveProducts(user, groceryListId, selection) {
      const saved = await prisma.$transaction(async (tx) => {
        const list = await tx.groceryList.findFirst({
          where: { id: groceryListId, ...accessibleBy(user) },
          select: { id: true, products: { select: productSelect } },
        });
        if (list === null) {
          return false;
        }
        const plan = planProductSave(list.products, selection);
        const start = Date.now();

        for (const { id, position } of plan.restore) {
          const fromHistory = list.products.some((product) => product.id === id && !product.inList);
          await tx.groceryProduct.update({
            where: { id },
            data: {
              inList: true,
              checkedAt: null,
              addedAt: new Date(start + position),
              ...(fromHistory ? { addedById: user.id } : {}),
            },
          });
        }
        await tx.groceryProduct.createMany({
          data: plan.create.map(({ label, position, checked }) => ({
            groceryListId: list.id,
            label,
            checkedAt: checked ? new Date(start) : null,
            addedAt: new Date(start + position),
            addedById: user.id,
          })),
        });
        await tx.groceryProduct.updateMany({
          where: { id: { in: plan.check } },
          data: { checkedAt: new Date(start) },
        });
        return true;
      });
      return saved ? detail(user, groceryListId) : null;
    },

    async deleteProduct(user, groceryListId, productId) {
      const { count } = await prisma.groceryProduct.deleteMany({
        where: { id: productId, groceryListId, groceryList: ownedBy(user) },
      });
      return count > 0;
    },

    async updateProduct(user, groceryListId, productId, changes) {
      return prisma.$transaction(async (tx) => {
        const siblings = await tx.groceryProduct.findMany({
          where: { groceryListId, groceryList: ownedBy(user) },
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

    async setProductChecked(user, groceryListId, productId, checked) {
      const where = {
        id: productId,
        groceryListId,
        inList: true,
        groceryList: accessibleBy(user),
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

    async setAllProductsChecked(user, groceryListId, checked) {
      const list = await prisma.groceryList.findFirst({
        where: { id: groceryListId, ...accessibleBy(user) },
        select: { id: true },
      });
      if (list === null) {
        return null;
      }
      await prisma.groceryProduct.updateMany({
        where: { groceryListId: list.id, inList: true, checkedAt: checked ? null : { not: null } },
        data: { checkedAt: checked ? new Date() : null },
      });
      return detail(user, groceryListId);
    },

    async shareGroceryList(user, groceryListId, emails) {
      const refusal = await prisma.$transaction(async (tx) => {
        const list = await tx.groceryList.findFirst({
          where: { id: groceryListId, ...ownedBy(user) },
          select: { owner: { select: { email: true } }, shares: { select: { email: true } } },
        });
        if (list === null) {
          return 'NOT_FOUND';
        }
        if (emails.includes(list.owner.email.toLowerCase())) {
          return 'OWN_EMAIL';
        }
        const all = new Set([...list.shares.map(({ email }) => email), ...emails]);
        if (all.size > SHARE_MAX_MEMBERS) {
          return 'TOO_MANY_MEMBERS';
        }
        await tx.groceryListShare.createMany({
          data: emails.map((email) => ({ groceryListId, email })),
          skipDuplicates: true,
        });
        return undefined;
      });
      if (refusal === undefined) {
        return detail(user, groceryListId);
      }
      return refusal === 'NOT_FOUND' ? null : refusal;
    },

    async removeShare(user, groceryListId, shareId) {
      const { count } = await prisma.groceryListShare.deleteMany({
        where: { id: shareId, groceryListId, groceryList: ownedBy(user) },
      });
      return count === 0 ? null : detail(user, groceryListId);
    },

    async leaveGroceryList({ email }, groceryListId) {
      if (email === null) {
        return false;
      }
      const { count } = await prisma.groceryListShare.deleteMany({
        where: { groceryListId, email },
      });
      return count > 0;
    },

    async getAudience(groceryListId) {
      const list = await prisma.groceryList.findUnique({
        where: { id: groceryListId },
        select: { ownerId: true, shares: { select: { email: true } } },
      });
      return list === null
        ? null
        : { ownerId: list.ownerId, emails: list.shares.map(({ email }) => email) };
    },
  };
}
