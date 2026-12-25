import { randomUUID } from 'node:crypto';

import {
  activityChangeSchema,
  balanceDay,
  dayOfMonth,
  findTagByName,
  monthOfDay,
  monthsDue,
  occurrenceDay,
  occurrenceDebitedAt,
  oppositeKind,
  recurrenceChanges,
  sortTags,
  transactionChanges,
  type ActivityChange,
  type ActivityEntry,
  type Card,
  type Currency,
  type Recurrence,
  type RecurrenceKind,
  type Tag,
  type TagBody,
  type TagInput,
  type Transaction,
  type TransactionKind,
} from '@javel/accountant-utils';
import { encodeCursor } from '@javel/shared-api';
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

/** Where the user placed an account, those never placed coming last. */
const placeOf = ({ positions }: { positions: { position: number }[] }) =>
  positions[0]?.position ?? Number.MAX_SAFE_INTEGER;

const personSelect = { id: true, name: true, image: true } as const;

/** Days are stored without a time, which Prisma reads and writes at midnight UTC. */
const toDate = (day: string) => new Date(`${day}T00:00:00Z`);
const toDay = (date: Date) => date.toISOString().slice(0, 10);

/** A moment given by the browser; `fallback` when it gives none, not even null. */
const toMoment = <T>(moment: string | null | undefined, fallback: T) =>
  moment === undefined ? fallback : moment === null ? null : new Date(moment);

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
  opening: true,
  debitedAt: true,
  card: { select: { skin: true, lastDigits: true, createdById: true } },
} as const;

/** What an account shows to `userId`, who exports it to their own document. */
const accountSelect = (userId: string) => ({
  id: true,
  name: true,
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

/** A transaction as `userId` sees it: the card that paid it is only told to its owner. */
function toTransaction(
  userId: string,
  {
    date,
    counterpart,
    tags,
    createdAt,
    debitedAt,
    card,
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
    opening: boolean;
    debitedAt: Date | null;
    card: { skin: string; lastDigits: string; createdById: string } | null;
  },
): Transaction {
  return {
    ...transaction,
    date: toDay(date),
    createdAt: createdAt.toISOString(),
    debitedAt: debitedAt?.toISOString() ?? null,
    transferAccount: counterpart?.account ?? null,
    cardPayment:
      card === null
        ? null
        : {
            card:
              card.createdById === userId ? { skin: card.skin, lastDigits: card.lastDigits } : null,
          },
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
  incomeLabel: true,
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
  incomeLabel: string | null;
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
  debitedAt: Date | null;
  createdById: string | null;
  tags: { tag: TagBody }[];
};

/** The transactions of a recurrence for months: one a month, two for a transfer. */
function occurrencesOf(recurrence: DueRecurrence, months: readonly string[]) {
  const { id: recurrenceId, kind, accountId, label, amount, createdById } = recurrence;
  const now = new Date();
  return months.flatMap((occurrence) => {
    const date = toDate(occurrenceDay(occurrence, recurrence.day));
    const debitedAt = occurrenceDebitedAt(recurrence, occurrence, now);
    const shared = { recurrenceId, occurrence, amount, date, debitedAt, createdById };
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

const cardSelect = {
  id: true,
  skin: true,
  holderName: true,
  lastDigits: true,
  lastUsedAt: true,
} as const;

const toCard = ({
  lastUsedAt,
  ...card
}: Omit<Card, 'lastUsedAt'> & { lastUsedAt: Date | null }) => ({
  ...card,
  lastUsedAt: lastUsedAt?.toISOString() ?? null,
});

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

type ActivityTables = Pick<PrismaClient, 'accountantActivity'>;

/**
 * Somebody invited or removed, as a user sees them: who signed in with their email, which only the
 * holder of the account is told.
 */
function presentMember<T extends Extract<ActivityChange, { member: unknown }>>(
  change: T,
  people: readonly (Person & { email: string })[],
  isOwner: boolean,
): T {
  const { email } = change.member;
  const found = people.find((person) => person.email.toLowerCase() === email);
  return {
    ...change,
    member: {
      email: isOwner ? email : null,
      person: found === undefined ? null : { id: found.id, name: found.name, image: found.image },
    },
  };
}

/** Writes what the user did in the history of an account. */
async function record(
  database: ActivityTables,
  accountId: string,
  user: AccountantUser,
  { kind, ...details }: ActivityChange,
): Promise<void> {
  await database.accountantActivity.create({
    data: { accountId, actorId: user.id, kind, details },
  });
}

/** What the history keeps of a transaction, and what tells its changes. */
const sideSelect = {
  id: true,
  accountId: true,
  kind: true,
  label: true,
  amount: true,
  date: true,
  debitedAt: true,
  counterpart: { select: { account: { select: { name: true } } } },
  tags: { select: { tag: { select: { name: true } } } },
} as const;

type Side = {
  id: string;
  accountId: string;
  kind: TransactionKind;
  label: string;
  amount: number;
  date: Date;
  debitedAt: Date | null;
  counterpart: { account: { name: string } } | null;
  tags: { tag: { name: string } }[];
};

const snapshotOf = ({ kind, label, amount, date, counterpart }: Side) => ({
  kind,
  label,
  amount,
  date: toDay(date),
  transferAccount: counterpart?.account.name ?? null,
});

/** What the history keeps of a transaction just added. */
const snapshotOfTransaction = ({ kind, label, amount, date }: Transaction) => ({
  kind,
  label,
  amount,
  date,
});

const stateOf = (side: Side) => ({
  ...snapshotOf(side),
  debitedAt: side.debitedAt?.toISOString() ?? null,
  tags: side.tags.map(({ tag }) => tag.name),
});

/** A transaction and, for a transfer, its other side, as the history keeps them. */
const readSides = (
  database: Pick<PrismaClient, 'accountantTransaction'>,
  transactionIds: readonly string[],
) =>
  database.accountantTransaction.findMany({
    where: { id: { in: [...transactionIds] } },
    select: sideSelect,
  });

/** What the history keeps of a recurrence. */
const recurrenceStateSelect = {
  kind: true,
  accountId: true,
  destinationAccountId: true,
  label: true,
  incomeLabel: true,
  amount: true,
  day: true,
  lastMonth: true,
  tags: { select: { tag: { select: { name: true } } } },
} as const;

type RecurrenceRow = {
  kind: RecurrenceKind;
  accountId: string;
  destinationAccountId: string | null;
  label: string;
  incomeLabel: string | null;
  amount: number;
  day: number;
  lastMonth: string | null;
  tags: { tag: { name: string } }[];
};

const recurrenceSnapshotOf = ({ kind, label, amount, day }: RecurrenceRow) => ({
  kind,
  label,
  amount,
  day,
});

const recurrenceStateOf = (recurrence: RecurrenceRow) => ({
  label: recurrence.label,
  incomeLabel: recurrence.incomeLabel,
  amount: recurrence.amount,
  day: recurrence.day,
  lastMonth: recurrence.lastMonth,
  tags: recurrence.tags.map(({ tag }) => tag.name),
});

/** The accounts whose history tells about a recurrence: its own, and where a transfer goes. */
const accountsOf = ({ accountId, destinationAccountId }: RecurrenceRow) =>
  destinationAccountId === null ? [accountId] : [accountId, destinationAccountId];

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
      transactions: transactions.map((transaction) => toTransaction(user.id, transaction)),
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
            owner: { select: personSelect },
            positions: { where: { userId: user.id }, select: { position: true } },
            _count: {
              select: {
                shares: true,
                cards: { where: { createdById: user.id, tokenHash: { not: null } } },
              },
            },
          },
          orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        }),
        prisma.accountantTransaction.groupBy({
          by: ['accountId', 'kind'],
          where: { account: accessibleBy(user), date: { lte: toDate(balanceDay(today)) } },
          _sum: { amount: true },
        }),
      ]);
      // Sorting is stable: accounts never placed stay from the oldest to the latest.
      const ordered = accounts.toSorted((a, b) => placeOf(a) - placeOf(b));
      return ordered.map(({ owner, _count: count, positions: _positions, ...account }) => ({
        ...account,
        holder: owner,
        role: roleOf(user, owner.id),
        shared: count.shares > 0,
        hasCards: count.cards > 0,
        balance: totals
          .filter(({ accountId }) => accountId === account.id)
          .reduce((balance, { kind, _sum: sum }) => {
            const amount = sum.amount ?? 0;
            return kind === 'INCOME' ? balance + amount : balance - amount;
          }, 0),
      }));
    },

    async reorderAccounts(user, accountIds) {
      await prisma.$transaction(async (database) => {
        const reached = await database.accountantAccount.findMany({
          where: { id: { in: [...accountIds] }, ...accessibleBy(user) },
          select: { id: true },
        });
        const reachedIds = new Set(reached.map(({ id }) => id));
        await database.accountantAccountPosition.deleteMany({ where: { userId: user.id } });
        await database.accountantAccountPosition.createMany({
          data: accountIds
            .filter((id) => reachedIds.has(id))
            .map((accountId, position) => ({ accountId, userId: user.id, position })),
          // The same person may be saving from another device.
          skipDuplicates: true,
        });
      });
    },

    async createAccount(user, { name, initialBalance, openingLabel, today }) {
      const accountId = await prisma.$transaction(async (database) => {
        const { id } = await database.accountantAccount.create({
          data: { name, ownerId: user.id },
          select: { id: true },
        });
        if (initialBalance !== 0) {
          await database.accountantTransaction.create({
            data: {
              accountId: id,
              kind: initialBalance > 0 ? 'INCOME' : 'EXPENSE',
              label: openingLabel,
              amount: Math.abs(initialBalance),
              date: toDate(today ?? toDay(new Date())),
              opening: true,
              debitedAt: new Date(),
              createdById: user.id,
            },
          });
        }
        await record(database, id, user, { kind: 'ACCOUNT_CREATED', name });
        return id;
      });
      const account = await getAccount(user, accountId);
      if (account === null) {
        throw new Error('The account just created is missing.');
      }
      return account;
    },

    async updateAccount(user, accountId, input) {
      const found = await prisma.$transaction(async (database) => {
        const before = await database.accountantAccount.findFirst({
          where: { id: accountId, ...accessibleBy(user) },
          select: { name: true },
        });
        if (before === null) {
          return false;
        }
        await database.accountantAccount.update({ where: { id: accountId }, data: input });
        if (before.name !== input.name) {
          await record(database, accountId, user, {
            kind: 'ACCOUNT_CHANGED',
            name: { from: before.name, to: input.name },
          });
        }
        return true;
      });
      return found ? getAccount(user, accountId) : null;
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
        const existing = account.shares.map(({ email }) => email);
        const added = [...new Set(emails)].filter((email) => !existing.includes(email));
        if (existing.length + added.length > SHARE_MAX_MEMBERS) {
          return 'TOO_MANY_MEMBERS';
        }
        await database.accountantAccountShare.createMany({
          data: added.map((email) => ({ accountId, email })),
          skipDuplicates: true,
        });
        for (const email of added) {
          // oxlint-disable-next-line no-await-in-loop -- a transaction runs its queries one by one.
          await record(database, accountId, user, {
            kind: 'MEMBER_INVITED',
            member: { email, person: null },
          });
        }
        return undefined;
      });
      if (refusal === undefined) {
        return getAccount(user, accountId);
      }
      return refusal === 'NOT_FOUND' ? null : refusal;
    },

    async removeAccountShare(user, accountId, shareId) {
      const removed = await prisma.$transaction(async (database) => {
        const share = await database.accountantAccountShare.findFirst({
          where: { id: shareId, accountId, account: ownedBy(user) },
          select: { email: true },
        });
        if (share === null) {
          return false;
        }
        await database.accountantAccountShare.delete({ where: { id: shareId } });
        await record(database, accountId, user, {
          kind: 'MEMBER_REMOVED',
          member: { email: share.email, person: null },
        });
        return true;
      });
      return removed ? getAccount(user, accountId) : null;
    },

    async leaveAccount(user, accountId) {
      const { email } = user;
      if (email === null) {
        return false;
      }
      return prisma.$transaction(async (database) => {
        const { count } = await database.accountantAccountShare.deleteMany({
          where: { accountId, email },
        });
        if (count > 0) {
          await record(database, accountId, user, { kind: 'MEMBER_LEFT' });
        }
        return count > 0;
      });
    },

    async getAudience({ accountIds = [], transactionId, recurrenceId }) {
      const ids = new Set(accountIds);
      if (transactionId !== undefined) {
        const transaction = await prisma.accountantTransaction.findUnique({
          where: { id: transactionId },
          select: {
            accountId: true,
            counterpart: { select: { accountId: true } },
            counterpartOf: { select: { accountId: true } },
          },
        });
        for (const side of [transaction, transaction?.counterpart, transaction?.counterpartOf]) {
          if (side !== null && side !== undefined) {
            ids.add(side.accountId);
          }
        }
      }
      if (recurrenceId !== undefined) {
        const recurrence = await prisma.accountantRecurrence.findUnique({
          where: { id: recurrenceId },
          select: { accountId: true, destinationAccountId: true },
        });
        if (recurrence !== null) {
          ids.add(recurrence.accountId);
          if (recurrence.destinationAccountId !== null) {
            ids.add(recurrence.destinationAccountId);
          }
        }
      }
      const accounts = await prisma.accountantAccount.findMany({
        where: { id: { in: [...ids] } },
        select: { id: true, ownerId: true, shares: { select: { email: true } } },
      });
      return accounts.map(({ id, ownerId, shares }) => ({
        accountId: id,
        ownerId,
        emails: shares.map(({ email }) => email),
      }));
    },

    async recordExport(user, accountId, months) {
      const account = await prisma.accountantAccount.findFirst({
        where: { id: accountId, ...accessibleBy(user) },
        select: { id: true },
      });
      if (account !== null) {
        await record(prisma, accountId, user, { kind: 'ACCOUNT_EXPORTED', months: [...months] });
      }
    },

    async listActivity(user, accountId, { cursor, limit }) {
      const account = await prisma.accountantAccount.findFirst({
        where: { id: accountId, ...accessibleBy(user) },
        select: { ownerId: true },
      });
      if (account === null) {
        return null;
      }
      const rows = await prisma.accountantActivity.findMany({
        where: {
          accountId,
          ...(cursor === undefined
            ? {}
            : {
                OR: [
                  { createdAt: { lt: cursor.date } },
                  { createdAt: cursor.date, id: { lt: cursor.id } },
                ],
              }),
        },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: limit + 1,
        select: {
          id: true,
          kind: true,
          details: true,
          createdAt: true,
          actor: { select: personSelect },
        },
      });
      const page = rows.slice(0, limit);
      const last = page.at(-1);
      const changes = page.map(({ kind, details }) =>
        activityChangeSchema.safeParse({
          ...(typeof details === 'object' && details !== null && !Array.isArray(details)
            ? details
            : {}),
          kind,
        }),
      );
      const emails = changes.flatMap(({ data }) =>
        data !== undefined && 'member' in data && data.member.email !== null
          ? [data.member.email]
          : [],
      );
      const people =
        emails.length === 0
          ? []
          : await prisma.user.findMany({
              where: { email: { in: emails }, emailVerified: true },
              select: { ...personSelect, email: true },
            });
      const isOwner = roleOf(user, account.ownerId) === 'owner';
      return {
        items: page.flatMap(({ id, createdAt, actor }, index): ActivityEntry[] => {
          const change = changes[index]?.data;
          if (change === undefined) {
            // Written by an older version that the history no longer reads.
            return [];
          }
          return [
            {
              id,
              actor,
              createdAt: createdAt.toISOString(),
              change: 'member' in change ? presentMember(change, people, isOwner) : change,
            },
          ];
        }),
        nextCursor:
          rows.length > limit && last !== undefined
            ? encodeCursor({ date: last.createdAt, id: last.id })
            : null,
      };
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

    async addTransaction(user, accountId, { date, debitedAt, tags, ...body }, cardId) {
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
        const transaction = toTransaction(
          user.id,
          await database.accountantTransaction.create({
            data: {
              ...body,
              date: toDate(date),
              debitedAt: toMoment(debitedAt, null),
              accountId,
              createdById: user.id,
              cardId: cardId ?? null,
              tags: { create: tagIds.map((tagId) => ({ tagId })) },
            },
            select: transactionSelect,
          }),
        );
        if (cardId !== undefined) {
          await database.accountantCard.update({
            where: { id: cardId },
            data: { lastUsedAt: new Date() },
          });
        }
        await record(database, accountId, user, {
          kind: 'TRANSACTION_ADDED',
          transaction: { ...snapshotOfTransaction(transaction), transferAccount: null },
        });
        return transaction;
      });
    },

    async transfer(user, { sourceAccountId, destinationAccountId, amount, ...body }) {
      const reachable = await prisma.accountantAccount.findMany({
        where: { id: { in: [sourceAccountId, destinationAccountId] }, ...accessibleBy(user) },
        select: { id: true, name: true },
      });
      const nameOf = (accountId: string) =>
        reachable.find(({ id }) => id === accountId)?.name ?? '';
      if (reachable.length !== 2) {
        return false;
      }
      const date = toDate(body.date);
      const debitedAt = toMoment(body.debitedAt, new Date());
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
              debitedAt,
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
              debitedAt,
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
        const sent = { amount, date: body.date };
        await record(database, sourceAccountId, user, {
          kind: 'TRANSACTION_ADDED',
          transaction: {
            kind: 'EXPENSE',
            label: body.expenseLabel,
            ...sent,
            transferAccount: nameOf(destinationAccountId),
          },
        });
        await record(database, destinationAccountId, user, {
          kind: 'TRANSACTION_ADDED',
          transaction: {
            kind: 'INCOME',
            label: body.incomeLabel,
            ...sent,
            transferAccount: nameOf(sourceAccountId),
          },
        });
      });
      return true;
    },

    async updateTransaction(user, accountId, transactionId, { date, debitedAt, tags, ...body }) {
      const { kind, amount } = body;
      const day = toDate(date);
      return prisma.$transaction(async (database) => {
        const found = await database.accountantTransaction.findFirst({
          // The opening transaction never changes.
          where: { id: transactionId, accountId, opening: false, account: accessibleBy(user) },
          select: { counterpartId: true, debitedAt: true },
        });
        if (found === null) {
          return null;
        }
        const moment = toMoment(debitedAt, found.debitedAt);
        const ids = [transactionId, ...(found.counterpartId === null ? [] : [found.counterpartId])];
        const before = await readSides(database, ids);
        const [transaction] = await database.accountantTransaction.updateManyAndReturn({
          where: { id: transactionId },
          data: { ...body, date: day, debitedAt: moment },
          select: { id: true, accountId: true },
        });
        if (transaction === undefined) {
          return null;
        }
        // The label is the only thing the two sides of a transfer do not share. The other side
        // changes too, even in an account that the user does not reach.
        const counterparts = await database.accountantTransaction.updateManyAndReturn({
          where: { counterpartId: transactionId },
          data: { kind: oppositeKind(kind), amount, date: day, debitedAt: moment },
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
        for (const after of await readSides(database, ids)) {
          const previous = before.find(({ id }) => id === after.id);
          const changes =
            previous === undefined ? null : transactionChanges(stateOf(previous), stateOf(after));
          if (changes !== null) {
            // oxlint-disable-next-line no-await-in-loop -- a transaction runs its queries one by one.
            await record(database, after.accountId, user, {
              kind: 'TRANSACTION_CHANGED',
              transaction: snapshotOf(after),
              changes,
            });
          }
        }
        return toTransaction(
          user.id,
          await database.accountantTransaction.findUniqueOrThrow({
            where: { id: transactionId },
            select: transactionSelect,
          }),
        );
      });
    },

    async deleteTransaction(user, accountId, transactionId) {
      return prisma.$transaction(async (database) => {
        const found = await database.accountantTransaction.findFirst({
          // The opening transaction never changes.
          where: { id: transactionId, accountId, opening: false, account: accessibleBy(user) },
          select: { counterpartId: true },
        });
        if (found === null) {
          return false;
        }
        const ids = [transactionId, ...(found.counterpartId === null ? [] : [found.counterpartId])];
        const sides = await readSides(database, ids);
        // Both sides of a transfer go, wherever the other one is.
        await database.accountantTransaction.deleteMany({ where: { id: { in: ids } } });
        for (const side of sides) {
          // oxlint-disable-next-line no-await-in-loop -- a transaction runs its queries one by one.
          await record(database, side.accountId, user, {
            kind: 'TRANSACTION_DELETED',
            transaction: snapshotOf(side),
          });
        }
        return true;
      });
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
          debitedAt: true,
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
        const created = await database.accountantRecurrence.create({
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
            debitedAt: toMoment(body.debitedAt, body.kind === 'TRANSFER' ? new Date() : null),
            createdById: user.id,
            tags: { create: tagIds.map((tagId) => ({ tagId })) },
          },
          select: { ...recurrenceStateSelect, ...recurrenceSelect },
        });
        for (const id of accountsOf(created)) {
          // oxlint-disable-next-line no-await-in-loop -- a transaction runs its queries one by one.
          await record(database, id, user, {
            kind: 'RECURRENCE_CREATED',
            recurrence: recurrenceSnapshotOf(created),
          });
        }
        return toRecurrence(created);
      });
    },

    async updateRecurrence(user, recurrenceId, { today, tags, ...body }) {
      const recurrence = await prisma.accountantRecurrence.findFirst({
        where: { id: recurrenceId, account: accessibleBy(user) },
        select: { ...recurrenceStateSelect, firstMonth: true, generatedThrough: true },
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
            label: body.label,
            ...(isTransfer && body.incomeLabel !== undefined
              ? { incomeLabel: body.incomeLabel }
              : {}),
            amount: body.amount,
            day: body.day,
            lastMonth: body.lastMonth,
            // Months after the old end were gone through without a transaction: they are due again.
            ...(lastMonth !== null && generatedThrough !== null && generatedThrough > lastMonth
              ? { generatedThrough: lastMonth }
              : {}),
            tags: { create: tagIds.map((tagId) => ({ tagId })) },
          },
          select: { ...recurrenceStateSelect, ...recurrenceSelect },
        });
        const changes = recurrenceChanges(
          recurrenceStateOf(recurrence),
          recurrenceStateOf(updated),
        );
        if (changes !== null) {
          for (const id of accountsOf(updated)) {
            // oxlint-disable-next-line no-await-in-loop -- a transaction runs its queries one by one.
            await record(database, id, user, {
              kind: 'RECURRENCE_CHANGED',
              recurrence: recurrenceSnapshotOf(updated),
              changes,
            });
          }
        }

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
        for (const { id, accountId, occurrence } of kept) {
          const day = occurrence === null ? null : occurrenceDay(occurrence, body.day);
          // oxlint-disable-next-line no-await-in-loop -- a transaction runs its queries one by one.
          await database.accountantTransaction.update({
            where: { id },
            data: {
              // The income of a transfer is in the account it goes to.
              label:
                accountId === updated.accountId
                  ? updated.label
                  : (updated.incomeLabel ?? updated.label),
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
        const recurrence = await database.accountantRecurrence.findFirst({
          where: reached,
          select: recurrenceStateSelect,
        });
        if (recurrence === null) {
          return false;
        }
        for (const id of accountsOf(recurrence)) {
          // oxlint-disable-next-line no-await-in-loop -- a transaction runs its queries one by one.
          await record(database, id, user, {
            kind: 'RECURRENCE_STOPPED',
            recurrence: recurrenceSnapshotOf(recurrence),
          });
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
      if (findTagByName(account.tags, body.name) !== undefined) {
        return 'TAKEN';
      }
      return prisma.$transaction(async (database) => {
        const tag = await database.accountantTag.create({
          data: { ...body, accountId },
          select: tagSummarySelect,
        });
        await record(database, accountId, user, {
          kind: 'TAG_CREATED',
          tag: { name: tag.name, color: tag.color },
        });
        return toTagSummary(tag);
      });
    },

    async updateTag(user, accountId, tagId, body) {
      const account = await prisma.accountantAccount.findFirst({
        where: { id: accountId, ...accessibleBy(user) },
        select: { tags: { select: { id: true, name: true, color: true } } },
      });
      const previous = account?.tags.find(({ id }) => id === tagId);
      if (account === null || previous === undefined) {
        return null;
      }
      const others = account.tags.filter(({ id }) => id !== tagId);
      if (findTagByName(others, body.name) !== undefined) {
        return 'TAKEN';
      }
      return prisma.$transaction(async (database) => {
        const tag = await database.accountantTag.update({
          where: { id: tagId, accountId },
          data: body,
          select: tagSummarySelect,
        });
        if (previous.name !== tag.name || previous.color !== tag.color) {
          await record(database, accountId, user, {
            kind: 'TAG_CHANGED',
            tag: { name: tag.name, color: tag.color },
            previous: { name: previous.name, color: previous.color },
          });
        }
        return toTagSummary(tag);
      });
    },

    async deleteTag(user, accountId, tagId) {
      return prisma.$transaction(async (database) => {
        const tag = await database.accountantTag.findFirst({
          where: { id: tagId, accountId, account: accessibleBy(user) },
          select: { name: true, color: true },
        });
        if (tag === null) {
          return false;
        }
        await database.accountantTag.delete({ where: { id: tagId } });
        await record(database, accountId, user, { kind: 'TAG_DELETED', tag });
        return true;
      });
    },

    async listCards(user, accountId) {
      const account = await prisma.accountantAccount.findFirst({
        where: { id: accountId, ...accessibleBy(user) },
        select: {
          cards: {
            where: { createdById: user.id, tokenHash: { not: null } },
            select: cardSelect,
            orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
          },
        },
      });
      return account?.cards.map(toCard) ?? null;
    },

    async createCard(user, accountId, body, tokenHash) {
      const account = await prisma.accountantAccount.findFirst({
        where: { id: accountId, ...accessibleBy(user) },
        select: { id: true },
      });
      return account === null
        ? null
        : toCard(
            await prisma.accountantCard.create({
              data: { ...body, accountId, createdById: user.id, tokenHash },
              select: cardSelect,
            }),
          );
    },

    async updateCard(user, accountId, cardId, body) {
      const [card] = await prisma.accountantCard.updateManyAndReturn({
        where: {
          id: cardId,
          accountId,
          createdById: user.id,
          tokenHash: { not: null },
          account: accessibleBy(user),
        },
        data: body,
        select: cardSelect,
      });
      return card === undefined ? null : toCard(card);
    },

    async deleteCard(user, accountId, cardId) {
      const { count } = await prisma.accountantCard.updateMany({
        where: {
          id: cardId,
          accountId,
          createdById: user.id,
          tokenHash: { not: null },
          account: accessibleBy(user),
        },
        data: { tokenHash: null },
      });
      return count > 0;
    },

    async findCardByTokenHash(tokenHash) {
      const card = await prisma.accountantCard.findUnique({
        where: { tokenHash },
        select: {
          id: true,
          lastDigits: true,
          account: { select: { id: true, name: true } },
          createdBy: { select: { id: true, email: true, emailVerified: true } },
        },
      });
      if (card === null) {
        return null;
      }
      const { createdBy, ...found } = card;
      return {
        ...found,
        user: {
          id: createdBy.id,
          // As for a session: an unverified address opens no shared account.
          email: createdBy.emailVerified ? createdBy.email.toLowerCase() : null,
        },
      };
    },

    async hasCardPayment(cardId, { label, amount }, since) {
      const payment = await prisma.accountantTransaction.findFirst({
        where: { cardId, label, amount, createdAt: { gte: since } },
        select: { id: true },
      });
      return payment !== null;
    },
  };
}
