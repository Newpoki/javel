import { randomUUID } from 'node:crypto';

import {
  oppositeKind,
  type Currency,
  type Transaction,
  type TransactionKind,
} from '@javel/accountant-utils';
import type { PrismaClient } from '@javel/shared-db';

import type { AccountantRepository, AccountantUser } from './repository.ts';

/** The accounts a user can reach: those they created. Every query goes through it. */
function ownedBy({ id }: AccountantUser) {
  return { ownerId: id };
}

/** Days are stored without a time, which Prisma reads and writes at midnight UTC. */
const toDate = (day: string) => new Date(`${day}T00:00:00Z`);
const toDay = (date: Date) => date.toISOString().slice(0, 10);

const transactionSelect = {
  id: true,
  kind: true,
  label: true,
  amount: true,
  currency: true,
  date: true,
  counterpart: { select: { account: { select: { id: true, name: true } } } },
} as const;

const accountSelect = {
  id: true,
  name: true,
  initialBalance: true,
  owner: { select: { id: true, name: true, image: true } },
  transactions: {
    select: transactionSelect,
    orderBy: [{ date: 'desc' as const }, { createdAt: 'desc' as const }, { id: 'desc' as const }],
  },
};

function toTransaction({
  date,
  counterpart,
  ...transaction
}: {
  id: string;
  kind: TransactionKind;
  label: string;
  amount: number;
  currency: Currency;
  date: Date;
  counterpart: { account: { id: string; name: string } } | null;
}): Transaction {
  return {
    ...transaction,
    date: toDay(date),
    transferAccount: counterpart?.account ?? null,
  };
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
    const { owner, transactions, ...rest } = account;
    return { ...rest, holder: owner, transactions: transactions.map(toTransaction) };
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
      return { ...account, holder: owner, transactions: [] };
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

    async addTransaction(user, accountId, { date, ...body }) {
      const account = await prisma.accountantAccount.findFirst({
        where: { id: accountId, ...ownedBy(user) },
        select: { id: true },
      });
      if (account === null) {
        return null;
      }
      return toTransaction(
        await prisma.accountantTransaction.create({
          data: { ...body, date: toDate(date), accountId },
          select: transactionSelect,
        }),
      );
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
      // A single statement: both are saved, or neither, and they can point to each other.
      await prisma.accountantTransaction.createMany({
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
      return true;
    },

    async updateTransaction(user, accountId, transactionId, { date, ...body }) {
      const { kind, amount } = body;
      const day = toDate(date);
      return prisma.$transaction(async (database) => {
        const [transaction] = await database.accountantTransaction.updateManyAndReturn({
          where: { id: transactionId, accountId, account: ownedBy(user) },
          data: { ...body, date: day },
          select: transactionSelect,
        });
        if (transaction === undefined) {
          return null;
        }
        // The label is the only thing the two sides of a transfer do not share.
        await database.accountantTransaction.updateMany({
          where: { counterpartId: transactionId, account: ownedBy(user) },
          data: { kind: oppositeKind(kind), amount, date: day },
        });
        return toTransaction(transaction);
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
  };
}
