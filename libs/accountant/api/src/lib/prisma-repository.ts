import { randomUUID } from 'node:crypto';

import {
  findTagByName,
  oppositeKind,
  sortTags,
  type Currency,
  type Tag,
  type TagBody,
  type TagInput,
  type Transaction,
  type TransactionKind,
} from '@javel/accountant-utils';
import type { PrismaClient } from '@javel/shared-db';

import type { AccountantRepository, AccountantUser } from './repository.ts';

/** The accounts and tags a user can reach: those they created. Every query goes through it. */
function ownedBy({ id }: AccountantUser) {
  return { ownerId: id };
}

/** Days are stored without a time, which Prisma reads and writes at midnight UTC. */
const toDate = (day: string) => new Date(`${day}T00:00:00Z`);
const toDay = (date: Date) => date.toISOString().slice(0, 10);

const tagSelect = { id: true, name: true, color: true } as const;

const transactionSelect = {
  id: true,
  kind: true,
  label: true,
  amount: true,
  currency: true,
  date: true,
  recurrenceId: true,
  counterpart: { select: { account: { select: { id: true, name: true } } } },
  tags: { select: { tag: { select: tagSelect } } },
} as const;

const accountSelect = {
  id: true,
  name: true,
  initialBalance: true,
  spreadsheetId: true,
  owner: { select: { id: true, name: true, image: true } },
  transactions: {
    select: transactionSelect,
    orderBy: [{ date: 'desc' as const }, { createdAt: 'desc' as const }, { id: 'desc' as const }],
  },
};

function toTransaction({
  date,
  counterpart,
  tags,
  ...transaction
}: {
  id: string;
  kind: TransactionKind;
  label: string;
  amount: number;
  currency: Currency;
  date: Date;
  recurrenceId: string | null;
  counterpart: { account: { id: string; name: string } } | null;
  tags: { tag: Tag }[];
}): Transaction {
  return {
    ...transaction,
    date: toDay(date),
    transferAccount: counterpart?.account ?? null,
    tags: sortTags(tags.map(({ tag }) => tag)),
  };
}

const tagSummarySelect = {
  ...tagSelect,
  _count: {
    select: {
      // Both sides of a transfer count as one.
      transactions: {
        where: {
          transaction: {
            OR: [{ kind: 'EXPENSE' as const }, { counterpartId: null }],
          },
        },
      },
    },
  },
};

const toTagSummary = ({ _count: count, ...tag }: Tag & { _count: { transactions: number } }) => ({
  ...tag,
  transactionCount: count.transactions,
});

type TagTables = Pick<PrismaClient, 'accountantTag' | 'accountantTransactionTag'>;

/** The ids of the tags given to a transaction, creating the new ones. */
async function resolveTags(
  database: TagTables,
  user: AccountantUser,
  inputs: readonly TagInput[],
): Promise<string[]> {
  if (inputs.length === 0) {
    return [];
  }
  const owned = await database.accountantTag.findMany({
    where: ownedBy(user),
    select: { id: true, name: true },
  });
  const existing = inputs.flatMap((input) => {
    const tag =
      'id' in input ? owned.find(({ id }) => id === input.id) : findTagByName(owned, input.name);
    return tag === undefined ? [] : [tag.id];
  });
  const missing: TagBody[] = [];
  for (const input of inputs) {
    if (
      !('id' in input) &&
      findTagByName(owned, input.name) === undefined &&
      findTagByName(missing, input.name) === undefined
    ) {
      missing.push(input);
    }
  }
  const created = await database.accountantTag.createManyAndReturn({
    data: missing.map(({ name, color }) => ({ name, color, ...ownedBy(user) })),
    select: { id: true },
  });
  return [...new Set([...existing, ...created.map(({ id }) => id)])];
}

/** Gives the same tags to transactions, which have none yet. */
async function tagTransactions(
  database: TagTables,
  transactionIds: readonly string[],
  tagIds: readonly string[],
): Promise<void> {
  await database.accountantTransactionTag.createMany({
    data: transactionIds.flatMap((transactionId) =>
      tagIds.map((tagId) => ({ transactionId, tagId })),
    ),
  });
}

/** Accounts stored in PostgreSQL through Prisma. */
export function createPrismaAccountantRepository(prisma: PrismaClient): AccountantRepository {
  const getAccount: AccountantRepository['getAccount'] = async (user, accountId) => {
    const account = await prisma.accountantAccount.findFirst({
      where: { id: accountId, ...ownedBy(user) },
      select: accountSelect,
    });
    if (account === null) {
      return null;
    }
    const { owner, transactions, spreadsheetId, ...rest } = account;
    return {
      ...rest,
      holder: owner,
      transactions: transactions.map(toTransaction),
      hasExportDocument: spreadsheetId !== null,
    };
  };

  return {
    getAccount,

    async listAccounts(user, today) {
      const [accounts, totals] = await Promise.all([
        prisma.accountantAccount.findMany({
          where: ownedBy(user),
          select: {
            id: true,
            name: true,
            initialBalance: true,
            owner: { select: { id: true, name: true, image: true } },
          },
          orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        }),
        prisma.accountantTransaction.groupBy({
          by: ['accountId', 'kind'],
          where: { account: ownedBy(user), date: { lte: toDate(today) } },
          _sum: { amount: true },
        }),
      ]);
      return accounts.map(({ owner, initialBalance, ...account }) => ({
        ...account,
        holder: owner,
        balance: totals
          .filter(({ accountId }) => accountId === account.id)
          .reduce((balance, { kind, _sum: sum }) => {
            const amount = sum.amount ?? 0;
            return kind === 'INCOME' ? balance + amount : balance - amount;
          }, initialBalance),
      }));
    },

    async createAccount(user, input) {
      const { owner, ...account } = await prisma.accountantAccount.create({
        data: { ...input, ...ownedBy(user) },
        select: {
          id: true,
          name: true,
          initialBalance: true,
          owner: { select: { id: true, name: true, image: true } },
        },
      });
      return { ...account, holder: owner, transactions: [], hasExportDocument: false };
    },

    async updateAccount(user, accountId, input) {
      const { count } = await prisma.accountantAccount.updateMany({
        where: { id: accountId, ...ownedBy(user) },
        data: input,
      });
      return count === 0 ? null : getAccount(user, accountId);
    },

    async deleteAccount(user, accountId) {
      const { count } = await prisma.accountantAccount.deleteMany({
        where: { id: accountId, ...ownedBy(user) },
      });
      return count > 0;
    },

    getExportDocument(user, accountId) {
      return prisma.accountantAccount.findFirst({
        where: { id: accountId, ...ownedBy(user) },
        select: { spreadsheetId: true },
      });
    },

    async setExportDocument(user, accountId, spreadsheetId) {
      await prisma.accountantAccount.updateMany({
        where: { id: accountId, ...ownedBy(user) },
        data: { spreadsheetId },
      });
    },

    async addTransaction(user, accountId, { date, tags, ...body }) {
      const account = await prisma.accountantAccount.findFirst({
        where: { id: accountId, ...ownedBy(user) },
        select: { id: true },
      });
      if (account === null) {
        return null;
      }
      return prisma.$transaction(async (database) => {
        const tagIds = await resolveTags(database, user, tags);
        return toTransaction(
          await database.accountantTransaction.create({
            data: {
              ...body,
              date: toDate(date),
              accountId,
              tags: { create: tagIds.map((tagId) => ({ tagId })) },
            },
            select: transactionSelect,
          }),
        );
      });
    },

    async transfer(user, { sourceAccountId, destinationAccountId, amount, ...body }) {
      const reachable = await prisma.accountantAccount.count({
        where: { id: { in: [sourceAccountId, destinationAccountId] }, ...ownedBy(user) },
      });
      if (reachable !== 2) {
        return false;
      }
      const date = toDate(body.date);
      const expenseId = randomUUID();
      const incomeId = randomUUID();
      await prisma.$transaction(async (database) => {
        // A single statement, for them to point to each other.
        await database.accountantTransaction.createMany({
          data: [
            {
              id: expenseId,
              counterpartId: incomeId,
              accountId: sourceAccountId,
              kind: 'EXPENSE',
              label: body.expenseLabel,
              amount,
              date,
            },
            {
              id: incomeId,
              counterpartId: expenseId,
              accountId: destinationAccountId,
              kind: 'INCOME',
              label: body.incomeLabel,
              amount,
              date,
            },
          ],
        });
        await tagTransactions(
          database,
          [expenseId, incomeId],
          await resolveTags(database, user, body.tags),
        );
      });
      return true;
    },

    async updateTransaction(user, accountId, transactionId, { date, tags, ...body }) {
      const { kind, amount } = body;
      const day = toDate(date);
      return prisma.$transaction(async (database) => {
        const [transaction] = await database.accountantTransaction.updateManyAndReturn({
          where: { id: transactionId, accountId, account: ownedBy(user) },
          data: { ...body, date: day },
          select: { id: true },
        });
        if (transaction === undefined) {
          return null;
        }
        // The label is the only thing the two sides of a transfer do not share.
        const counterparts = await database.accountantTransaction.updateManyAndReturn({
          where: { counterpartId: transactionId, account: ownedBy(user) },
          data: { kind: oppositeKind(kind), amount, date: day },
          select: { id: true },
        });
        const ids = [transaction, ...counterparts].map(({ id }) => id);
        await database.accountantTransactionTag.deleteMany({
          where: { transactionId: { in: ids } },
        });
        await tagTransactions(database, ids, await resolveTags(database, user, tags));
        return toTransaction(
          await database.accountantTransaction.findUniqueOrThrow({
            where: { id: transactionId },
            select: transactionSelect,
          }),
        );
      });
    },

    async deleteTransaction(user, accountId, transactionId) {
      const reached = { id: transactionId, accountId, account: ownedBy(user) };
      // A single statement, for a transfer never to lose one side only.
      const { count } = await prisma.accountantTransaction.deleteMany({
        where: { OR: [reached, { counterpart: reached, account: ownedBy(user) }] },
      });
      return count > 0;
    },

    async listTags(user) {
      const tags = await prisma.accountantTag.findMany({
        where: ownedBy(user),
        select: tagSummarySelect,
      });
      return sortTags(tags.map(toTagSummary));
    },

    async createTag(user, body) {
      const owned = await prisma.accountantTag.findMany({
        where: ownedBy(user),
        select: { name: true },
      });
      return findTagByName(owned, body.name) === undefined
        ? toTagSummary(
            await prisma.accountantTag.create({
              data: { ...body, ...ownedBy(user) },
              select: tagSummarySelect,
            }),
          )
        : 'TAKEN';
    },

    async updateTag(user, tagId, body) {
      const owned = await prisma.accountantTag.findMany({
        where: ownedBy(user),
        select: { id: true, name: true },
      });
      if (!owned.some(({ id }) => id === tagId)) {
        return null;
      }
      const others = owned.filter(({ id }) => id !== tagId);
      return findTagByName(others, body.name) === undefined
        ? toTagSummary(
            await prisma.accountantTag.update({
              where: { id: tagId, ...ownedBy(user) },
              data: body,
              select: tagSummarySelect,
            }),
          )
        : 'TAKEN';
    },

    async deleteTag(user, tagId) {
      const { count } = await prisma.accountantTag.deleteMany({
        where: { id: tagId, ...ownedBy(user) },
      });
      return count > 0;
    },
  };
}
