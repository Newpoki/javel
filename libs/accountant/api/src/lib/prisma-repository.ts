import { randomUUID } from 'node:crypto';

import {
  dayOfMonth,
  findTagByName,
  monthOfDay,
  monthsDue,
  occurrenceDay,
  oppositeKind,
  sortTags,
  type Currency,
  type Recurrence,
  type RecurrenceKind,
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

const recurrenceSelect = {
  id: true,
  kind: true,
  account: { select: { id: true, name: true } },
  destinationAccount: { select: { id: true, name: true } },
  label: true,
  amount: true,
  day: true,
  firstMonth: true,
  lastMonth: true,
  tags: { select: { tag: { select: tagSelect } } },
} as const;

function toRecurrence({
  destinationAccount,
  tags,
  ...recurrence
}: {
  id: string;
  kind: RecurrenceKind;
  account: { id: string; name: string };
  destinationAccount: { id: string; name: string } | null;
  label: string;
  amount: number;
  day: number;
  firstMonth: string;
  lastMonth: string | null;
  tags: { tag: Tag }[];
}): Recurrence {
  return {
    ...recurrence,
    destination: destinationAccount,
    tags: sortTags(tags.map(({ tag }) => tag)),
  };
}

/** What a recurrence needs to add its transactions. */
type DueRecurrence = {
  id: string;
  kind: RecurrenceKind;
  accountId: string;
  destinationAccountId: string | null;
  label: string;
  incomeLabel: string | null;
  amount: number;
  day: number;
  firstMonth: string;
  lastMonth: string | null;
  generatedThrough: string | null;
  tags: { tagId: string }[];
};

/** The transactions of a recurrence for months: one a month, two for a transfer. */
function occurrencesOf(recurrence: DueRecurrence, months: readonly string[]) {
  const { id: recurrenceId, kind, accountId, label, amount } = recurrence;
  return months.flatMap((occurrence) => {
    const date = toDate(occurrenceDay(occurrence, recurrence.day));
    const shared = { recurrenceId, occurrence, amount, date };
    if (kind !== 'TRANSFER' || recurrence.destinationAccountId === null) {
      return [{ id: randomUUID(), accountId, kind: transactionKindOf(kind), label, ...shared }];
    }
    const expenseId = randomUUID();
    const incomeId = randomUUID();
    return [
      {
        id: expenseId,
        counterpartId: incomeId,
        accountId,
        kind: 'EXPENSE' as const,
        label,
        ...shared,
      },
      {
        id: incomeId,
        counterpartId: expenseId,
        accountId: recurrence.destinationAccountId,
        kind: 'INCOME' as const,
        label: recurrence.incomeLabel ?? label,
        ...shared,
      },
    ];
  });
}

/** The kind of the transactions of a recurrence that is not a transfer. */
const transactionKindOf = (kind: RecurrenceKind): TransactionKind =>
  kind === 'INCOME' ? 'INCOME' : 'EXPENSE';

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

    async catchUp(user, through) {
      const recurrences = await prisma.accountantRecurrence.findMany({
        where: {
          account: ownedBy(user),
          firstMonth: { lte: through },
          OR: [{ generatedThrough: null }, { generatedThrough: { lt: through } }],
        },
        select: {
          id: true,
          kind: true,
          accountId: true,
          destinationAccountId: true,
          label: true,
          incomeLabel: true,
          amount: true,
          day: true,
          firstMonth: true,
          lastMonth: true,
          generatedThrough: true,
          tags: { select: { tagId: true } },
        },
      });
      await Promise.all(
        recurrences.map((recurrence) =>
          prisma.$transaction(async (database) => {
            // Only one request goes through a month: the others wait for it, then find it done.
            const { count } = await database.accountantRecurrence.updateMany({
              where: { id: recurrence.id, generatedThrough: recurrence.generatedThrough },
              data: { generatedThrough: through },
            });
            const added = occurrencesOf(recurrence, monthsDue(recurrence, through));
            if (count === 0 || added.length === 0) {
              return;
            }
            await database.accountantTransaction.createMany({ data: added });
            await tagTransactions(
              database,
              added.map(({ id }) => id),
              recurrence.tags.map(({ tagId }) => tagId),
            );
          }),
        ),
      );
    },

    async listRecurrences(user, accountId) {
      const account = await prisma.accountantAccount.findFirst({
        where: { id: accountId, ...ownedBy(user) },
        select: { id: true },
      });
      if (account === null) {
        return null;
      }
      const recurrences = await prisma.accountantRecurrence.findMany({
        where: {
          account: ownedBy(user),
          OR: [{ accountId }, { destinationAccountId: accountId }],
        },
        select: recurrenceSelect,
        orderBy: [{ day: 'asc' }, { label: 'asc' }, { id: 'asc' }],
      });
      return recurrences.map(toRecurrence);
    },

    async createRecurrence(user, accountId, { firstDate, tags, ...body }) {
      const destinationAccountId = body.kind === 'TRANSFER' ? body.destinationAccountId : null;
      const accountIds = [
        accountId,
        ...(destinationAccountId === null ? [] : [destinationAccountId]),
      ];
      const reachable = await prisma.accountantAccount.count({
        where: { id: { in: accountIds }, ...ownedBy(user) },
      });
      if (reachable !== new Set(accountIds).size) {
        return null;
      }
      return prisma.$transaction(async (database) => {
        const tagIds = await resolveTags(database, user, tags);
        return toRecurrence(
          await database.accountantRecurrence.create({
            data: {
              accountId,
              destinationAccountId,
              kind: body.kind,
              label: body.kind === 'TRANSFER' ? body.expenseLabel : body.label,
              incomeLabel: body.kind === 'TRANSFER' ? body.incomeLabel : null,
              amount: body.amount,
              day: dayOfMonth(firstDate),
              firstMonth: monthOfDay(firstDate),
              lastMonth: body.lastMonth,
              tags: { create: tagIds.map((tagId) => ({ tagId })) },
            },
            select: recurrenceSelect,
          }),
        );
      });
    },

    async updateRecurrence(user, recurrenceId, { today, tags, ...body }) {
      const recurrence = await prisma.accountantRecurrence.findFirst({
        where: { id: recurrenceId, account: ownedBy(user) },
        select: { kind: true, firstMonth: true, lastMonth: true, generatedThrough: true },
      });
      if (recurrence === null) {
        return null;
      }
      if (body.lastMonth !== null && body.lastMonth < recurrence.firstMonth) {
        return 'INVALID';
      }
      const { lastMonth, generatedThrough } = recurrence;
      const isTransfer = recurrence.kind === 'TRANSFER';
      return prisma.$transaction(async (database) => {
        const tagIds = await resolveTags(database, user, tags);
        await database.accountantRecurrenceTag.deleteMany({ where: { recurrenceId } });
        const updated = await database.accountantRecurrence.update({
          where: { id: recurrenceId },
          data: {
            ...(isTransfer ? {} : { label: body.label }),
            amount: body.amount,
            day: body.day,
            lastMonth: body.lastMonth,
            // Months after the old end were gone through without a transaction: they are due again.
            ...(lastMonth !== null && generatedThrough !== null && generatedThrough > lastMonth
              ? { generatedThrough: lastMonth }
              : {}),
            tags: { create: tagIds.map((tagId) => ({ tagId })) },
          },
          select: recurrenceSelect,
        });

        const upcoming = await database.accountantTransaction.findMany({
          where: { recurrenceId, date: { gt: toDate(today) } },
          select: { id: true, occurrence: true },
        });
        const ended = upcoming.filter(
          ({ occurrence }) =>
            body.lastMonth !== null && occurrence !== null && occurrence > body.lastMonth,
        );
        await database.accountantTransaction.deleteMany({
          where: { id: { in: ended.map(({ id }) => id) } },
        });
        const kept = upcoming.filter((transaction) => !ended.includes(transaction));
        for (const { id, occurrence } of kept) {
          const day = occurrence === null ? null : occurrenceDay(occurrence, body.day);
          // oxlint-disable-next-line no-await-in-loop -- a transaction runs its queries one by one.
          await database.accountantTransaction.update({
            where: { id },
            data: {
              ...(isTransfer ? {} : { label: body.label }),
              amount: body.amount,
              // Unless the new day is already past: it stays where it is.
              ...(day !== null && day > today ? { date: toDate(day) } : {}),
            },
          });
        }
        const keptIds = kept.map(({ id }) => id);
        await database.accountantTransactionTag.deleteMany({
          where: { transactionId: { in: keptIds } },
        });
        await tagTransactions(database, keptIds, tagIds);
        return toRecurrence(updated);
      });
    },

    async stopRecurrence(user, recurrenceId, today) {
      return prisma.$transaction(async (database) => {
        const reached = { id: recurrenceId, account: ownedBy(user) };
        if ((await database.accountantRecurrence.count({ where: reached })) === 0) {
          return false;
        }
        await database.accountantTransaction.deleteMany({
          where: { recurrenceId, date: { gt: toDate(today) } },
        });
        await database.accountantRecurrence.deleteMany({ where: reached });
        return true;
      });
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
