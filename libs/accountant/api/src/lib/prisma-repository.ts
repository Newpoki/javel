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
import {
  presentSharing,
  roleOf,
  SHARE_MAX_MEMBERS,
  type Person,
} from '@javel/shared-utils/sharing';

import type { AccountantRepository, AccountantUser } from './repository.ts';

/** The accounts a user can reach: their own and those shared with their email. */
function accessibleBy({ id, email }: AccountantUser) {
  return {
    OR: [{ ownerId: id }, ...(email === null ? [] : [{ shares: { some: { email } } }])],
  };
}

/** The accounts a user can delete and share. */
function ownedBy({ id }: AccountantUser) {
  return { ownerId: id };
}

const personSelect = { id: true, name: true, image: true } as const;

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
  createdBy: { select: personSelect },
  createdAt: true,
} as const;

/** What an account shows to `userId`, who exports it to their own document. */
const accountSelect = (userId: string) => ({
  id: true,
  name: true,
  initialBalance: true,
  exports: { where: { userId }, select: { id: true } },
  shares: {
    select: { id: true, email: true },
    orderBy: [{ createdAt: 'asc' as const }, { id: 'asc' as const }],
  },
  owner: { select: personSelect },
  transactions: {
    select: transactionSelect,
    orderBy: [{ date: 'desc' as const }, { createdAt: 'desc' as const }, { id: 'desc' as const }],
  },
});

function toTransaction({
  date,
  counterpart,
  tags,
  createdAt,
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
  createdBy: Person | null;
  createdAt: Date;
}): Transaction {
  return {
    ...transaction,
    date: toDay(date),
    createdAt: createdAt.toISOString(),
    transferAccount: counterpart?.account ?? null,
    tags: sortTags(tags.map(({ tag }) => tag)),
  };
}

const tagSummarySelect = {
  ...tagSelect,
  // The other side of a transfer has the tags of its own account.
  _count: { select: { transactions: true } },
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
  createdById: string | null;
  tags: { tag: TagBody }[];
};

/** The transactions of a recurrence for months: one a month, two for a transfer. */
function occurrencesOf(recurrence: DueRecurrence, months: readonly string[]) {
  const { id: recurrenceId, kind, accountId, label, amount, createdById } = recurrence;
  return months.flatMap((occurrence) => {
    const date = toDate(occurrenceDay(occurrence, recurrence.day));
    const shared = { recurrenceId, occurrence, amount, date, createdById };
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

/**
 * The name and colour of each tag given: found by id among the tags of `accountIds`, the others
 * left out, or as they come for a new one.
 */
async function describeTags(
  database: TagTables,
  accountIds: readonly string[],
  inputs: readonly TagInput[],
): Promise<TagBody[]> {
  const ids = inputs.flatMap((input) => ('id' in input ? [input.id] : []));
  const known =
    ids.length === 0
      ? []
      : await database.accountantTag.findMany({
          where: { id: { in: ids }, accountId: { in: [...accountIds] } },
          select: { id: true, name: true, color: true },
        });
  return inputs.flatMap((input) =>
    'id' in input
      ? known.filter(({ id }) => id === input.id).map(({ name, color }) => ({ name, color }))
      : [input],
  );
}

/** The ids of the tags of an account with these names, whatever their case, creating the missing ones. */
async function resolveTags(
  database: TagTables,
  accountId: string,
  bodies: readonly TagBody[],
): Promise<string[]> {
  if (bodies.length === 0) {
    return [];
  }
  const own = await database.accountantTag.findMany({
    where: { accountId },
    select: { id: true, name: true },
  });
  const existing = bodies.flatMap(({ name }) => findTagByName(own, name)?.id ?? []);
  const missing: TagBody[] = [];
  for (const body of bodies) {
    if (
      findTagByName(own, body.name) === undefined &&
      findTagByName(missing, body.name) === undefined
    ) {
      missing.push(body);
    }
  }
  const created = await database.accountantTag.createManyAndReturn({
    data: missing.map(({ name, color }) => ({ name, color, accountId })),
    select: { id: true },
  });
  return [...new Set([...existing, ...created.map(({ id }) => id)])];
}

/** Tags transactions, which have none yet, each with the tags of its own account named `bodies`. */
async function tagEach(
  database: TagTables,
  transactions: readonly { id: string; accountId: string }[],
  bodies: readonly TagBody[],
): Promise<void> {
  for (const accountId of new Set(transactions.map((transaction) => transaction.accountId))) {
    // oxlint-disable-next-line no-await-in-loop -- a transaction runs its queries one by one.
    const tagIds = await resolveTags(database, accountId, bodies);
    // oxlint-disable-next-line no-await-in-loop -- a transaction runs its queries one by one.
    await tagTransactions(
      database,
      transactions.filter((transaction) => transaction.accountId === accountId).map(({ id }) => id),
      tagIds,
    );
  }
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
      where: { id: accountId, ...accessibleBy(user) },
      select: accountSelect(user.id),
    });
    if (account === null) {
      return null;
    }
    const { owner, transactions, exports, shares, ...rest } = account;
    const people = await prisma.user.findMany({
      where: { email: { in: shares.map(({ email }) => email) }, emailVerified: true },
      select: { ...personSelect, email: true },
    });
    return {
      ...rest,
      ...presentSharing({ user, ownerId: owner.id, shares, people }),
      holder: owner,
      transactions: transactions.map(toTransaction),
      hasExportDocument: exports.length > 0,
    };
  };

  return {
    getAccount,

    async listAccounts(user, today) {
      const [accounts, totals] = await Promise.all([
        prisma.accountantAccount.findMany({
          where: accessibleBy(user),
          select: {
            id: true,
            name: true,
            initialBalance: true,
            owner: { select: personSelect },
            _count: { select: { shares: true } },
          },
          orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        }),
        prisma.accountantTransaction.groupBy({
          by: ['accountId', 'kind'],
          where: { account: accessibleBy(user), date: { lte: toDate(today) } },
          _sum: { amount: true },
        }),
      ]);
      return accounts.map(({ owner, initialBalance, _count: count, ...account }) => ({
        ...account,
        holder: owner,
        role: roleOf(user, owner.id),
        shared: count.shares > 0,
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
        data: { ...input, ownerId: user.id },
        select: {
          id: true,
          name: true,
          initialBalance: true,
          owner: { select: personSelect },
        },
      });
      return {
        ...account,
        holder: owner,
        role: 'owner',
        shared: false,
        members: [],
        transactions: [],
        hasExportDocument: false,
      };
    },

    async updateAccount(user, accountId, input) {
      const { count } = await prisma.accountantAccount.updateMany({
        where: { id: accountId, ...accessibleBy(user) },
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

    async shareAccount(user, accountId, emails) {
      const refusal = await prisma.$transaction(async (database) => {
        const account = await database.accountantAccount.findFirst({
          where: { id: accountId, ...ownedBy(user) },
          select: { owner: { select: { email: true } }, shares: { select: { email: true } } },
        });
        if (account === null) {
          return 'NOT_FOUND';
        }
        if (emails.includes(account.owner.email.toLowerCase())) {
          return 'OWN_EMAIL';
        }
        const all = new Set([...account.shares.map(({ email }) => email), ...emails]);
        if (all.size > SHARE_MAX_MEMBERS) {
          return 'TOO_MANY_MEMBERS';
        }
        await database.accountantAccountShare.createMany({
          data: emails.map((email) => ({ accountId, email })),
          skipDuplicates: true,
        });
        return undefined;
      });
      if (refusal === undefined) {
        return getAccount(user, accountId);
      }
      return refusal === 'NOT_FOUND' ? null : refusal;
    },

    async removeAccountShare(user, accountId, shareId) {
      const { count } = await prisma.accountantAccountShare.deleteMany({
        where: { id: shareId, accountId, account: ownedBy(user) },
      });
      return count === 0 ? null : getAccount(user, accountId);
    },

    async leaveAccount({ email }, accountId) {
      if (email === null) {
        return false;
      }
      const { count } = await prisma.accountantAccountShare.deleteMany({
        where: { accountId, email },
      });
      return count > 0;
    },

    async getExportDocument(user, accountId) {
      const account = await prisma.accountantAccount.findFirst({
        where: { id: accountId, ...accessibleBy(user) },
        select: { exports: { where: { userId: user.id }, select: { spreadsheetId: true } } },
      });
      return account === null ? null : { spreadsheetId: account.exports[0]?.spreadsheetId ?? null };
    },

    async setExportDocument(user, accountId, spreadsheetId) {
      const account = await prisma.accountantAccount.findFirst({
        where: { id: accountId, ...accessibleBy(user) },
        select: { id: true },
      });
      if (account === null) {
        return;
      }
      await prisma.accountantExportDocument.upsert({
        where: { accountId_userId: { accountId, userId: user.id } },
        create: { accountId, userId: user.id, spreadsheetId },
        update: { spreadsheetId },
      });
    },

    async addTransaction(user, accountId, { date, tags, ...body }) {
      const account = await prisma.accountantAccount.findFirst({
        where: { id: accountId, ...accessibleBy(user) },
        select: { id: true },
      });
      if (account === null) {
        return null;
      }
      return prisma.$transaction(async (database) => {
        const tagIds = await resolveTags(
          database,
          accountId,
          await describeTags(database, [accountId], tags),
        );
        return toTransaction(
          await database.accountantTransaction.create({
            data: {
              ...body,
              date: toDate(date),
              accountId,
              createdById: user.id,
              tags: { create: tagIds.map((tagId) => ({ tagId })) },
            },
            select: transactionSelect,
          }),
        );
      });
    },

    async transfer(user, { sourceAccountId, destinationAccountId, amount, ...body }) {
      const reachable = await prisma.accountantAccount.count({
        where: { id: { in: [sourceAccountId, destinationAccountId] }, ...accessibleBy(user) },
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
              createdById: user.id,
            },
            {
              id: incomeId,
              counterpartId: expenseId,
              accountId: destinationAccountId,
              kind: 'INCOME',
              label: body.incomeLabel,
              amount,
              date,
              createdById: user.id,
            },
          ],
        });
        // Each side gets the tags of its own account, with the names of those chosen.
        await tagEach(
          database,
          [
            { id: expenseId, accountId: sourceAccountId },
            { id: incomeId, accountId: destinationAccountId },
          ],
          await describeTags(database, [sourceAccountId, destinationAccountId], body.tags),
        );
      });
      return true;
    },

    async updateTransaction(user, accountId, transactionId, { date, tags, ...body }) {
      const { kind, amount } = body;
      const day = toDate(date);
      return prisma.$transaction(async (database) => {
        const [transaction] = await database.accountantTransaction.updateManyAndReturn({
          where: { id: transactionId, accountId, account: accessibleBy(user) },
          data: { ...body, date: day },
          select: { id: true, accountId: true },
        });
        if (transaction === undefined) {
          return null;
        }
        // The label is the only thing the two sides of a transfer do not share. The other side
        // changes too, even in an account that the user does not reach.
        const counterparts = await database.accountantTransaction.updateManyAndReturn({
          where: { counterpartId: transactionId },
          data: { kind: oppositeKind(kind), amount, date: day },
          select: { id: true, accountId: true },
        });
        const sides = [transaction, ...counterparts];
        const bodies = await describeTags(
          database,
          sides.map((side) => side.accountId),
          tags,
        );
        await database.accountantTransactionTag.deleteMany({
          where: { transactionId: { in: sides.map(({ id }) => id) } },
        });
        await tagEach(database, sides, bodies);
        return toTransaction(
          await database.accountantTransaction.findUniqueOrThrow({
            where: { id: transactionId },
            select: transactionSelect,
          }),
        );
      });
    },

    async deleteTransaction(user, accountId, transactionId) {
      const reached = { id: transactionId, accountId, account: accessibleBy(user) };
      // A single statement, for a transfer never to lose one side only, wherever it is.
      const { count } = await prisma.accountantTransaction.deleteMany({
        where: { OR: [reached, { counterpart: reached }] },
      });
      return count > 0;
    },

    async catchUp(user, through) {
      const recurrences = await prisma.accountantRecurrence.findMany({
        where: {
          account: accessibleBy(user),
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
          createdById: true,
          tags: { select: { tag: { select: { name: true, color: true } } } },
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
            await tagEach(
              database,
              added,
              recurrence.tags.map(({ tag }) => tag),
            );
          }),
        ),
      );
    },

    async listRecurrences(user, accountId) {
      const account = await prisma.accountantAccount.findFirst({
        where: { id: accountId, ...accessibleBy(user) },
        select: { id: true },
      });
      if (account === null) {
        return null;
      }
      const recurrences = await prisma.accountantRecurrence.findMany({
        where: {
          account: accessibleBy(user),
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
        where: { id: { in: accountIds }, ...accessibleBy(user) },
      });
      if (reachable !== new Set(accountIds).size) {
        return null;
      }
      return prisma.$transaction(async (database) => {
        const tagIds = await resolveTags(
          database,
          accountId,
          await describeTags(database, accountIds, tags),
        );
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
              createdById: user.id,
              tags: { create: tagIds.map((tagId) => ({ tagId })) },
            },
            select: recurrenceSelect,
          }),
        );
      });
    },

    async updateRecurrence(user, recurrenceId, { today, tags, ...body }) {
      const recurrence = await prisma.accountantRecurrence.findFirst({
        where: { id: recurrenceId, account: accessibleBy(user) },
        select: {
          kind: true,
          accountId: true,
          destinationAccountId: true,
          firstMonth: true,
          lastMonth: true,
          generatedThrough: true,
        },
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
        const bodies = await describeTags(
          database,
          recurrence.destinationAccountId === null
            ? [recurrence.accountId]
            : [recurrence.accountId, recurrence.destinationAccountId],
          tags,
        );
        const tagIds = await resolveTags(database, recurrence.accountId, bodies);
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
          select: { id: true, accountId: true, occurrence: true },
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
        await database.accountantTransactionTag.deleteMany({
          where: { transactionId: { in: kept.map(({ id }) => id) } },
        });
        await tagEach(database, kept, bodies);
        return toRecurrence(updated);
      });
    },

    async stopRecurrence(user, recurrenceId, today) {
      return prisma.$transaction(async (database) => {
        const reached = { id: recurrenceId, account: accessibleBy(user) };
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

    async listTags(user, accountId) {
      const account = await prisma.accountantAccount.findFirst({
        where: { id: accountId, ...accessibleBy(user) },
        select: { tags: { select: tagSummarySelect } },
      });
      return account === null ? null : sortTags(account.tags.map(toTagSummary));
    },

    async createTag(user, accountId, body) {
      const account = await prisma.accountantAccount.findFirst({
        where: { id: accountId, ...accessibleBy(user) },
        select: { tags: { select: { name: true } } },
      });
      if (account === null) {
        return null;
      }
      return findTagByName(account.tags, body.name) === undefined
        ? toTagSummary(
            await prisma.accountantTag.create({
              data: { ...body, accountId },
              select: tagSummarySelect,
            }),
          )
        : 'TAKEN';
    },

    async updateTag(user, accountId, tagId, body) {
      const account = await prisma.accountantAccount.findFirst({
        where: { id: accountId, ...accessibleBy(user) },
        select: { tags: { select: { id: true, name: true } } },
      });
      if (account?.tags.some(({ id }) => id === tagId) !== true) {
        return null;
      }
      const others = account.tags.filter(({ id }) => id !== tagId);
      return findTagByName(others, body.name) === undefined
        ? toTagSummary(
            await prisma.accountantTag.update({
              where: { id: tagId, accountId },
              data: body,
              select: tagSummarySelect,
            }),
          )
        : 'TAKEN';
    },

    async deleteTag(user, accountId, tagId) {
      const { count } = await prisma.accountantTag.deleteMany({
        where: { id: tagId, accountId, account: accessibleBy(user) },
      });
      return count > 0;
    },
  };
}
