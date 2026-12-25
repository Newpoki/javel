import {
  presentSharing,
  roleOf,
  SHARE_MAX_MEMBERS,
  type Person,
  type ShareRefusal,
} from '@javel/shared-utils/sharing';

import {
  recurrenceChanges,
  transactionChanges,
  type ActivityChange,
  type ActivityEntry,
  type ActivityPage,
  type TransactionSnapshot,
} from './lib/activity.ts';
import { balanceDay, balanceOn, oppositeKind } from './lib/balance.ts';
import type {
  AccountDetail,
  AccountInput,
  AccountUpdate,
  AccountSummary,
  Card,
  CardBody,
  Recurrence,
  RecurrenceBody,
  RecurrenceKind,
  RecurrenceUpdate,
  Tag,
  TagBody,
  TagInput,
  TagSummary,
  Transaction,
  TransactionBody,
  TransactionKind,
  TransferBody,
} from './lib/contract.ts';
import {
  dayOfMonth,
  monthOfDay,
  monthsDue,
  occurrenceDay,
  occurrenceDebitedAt,
  type RecurrenceMonths,
} from './lib/recurrences.ts';
import { findTagByName, sortTags } from './lib/tags.ts';

/** In Node.js and browsers alike, whose types this library does without. */
declare function structuredClone<T>(value: T): T;
declare function btoa(data: string): string;

/** Latest first; those of a day from the last one added. */
const sort = (transactions: Transaction[]) =>
  transactions.toSorted((a, b) => (a.date === b.date ? 0 : a.date < b.date ? 1 : -1));

/** A signed-in user; without a verified email, nothing is shared with them. */
type User = { id: string; email?: string | null };

type StoredTag = Tag & { accountId: string };

/** The card of a user, who alone sees it. */
type StoredCard = Card & { accountId: string; user: User; tokenHash: string | null };

type StoredShare = { id: string; accountId: string; email: string };

type StoredRecurrence = RecurrenceMonths & {
  id: string;
  kind: RecurrenceKind;
  accountId: string;
  destinationAccountId: string | null;
  label: string;
  incomeLabel: string | null;
  amount: number;
  day: number;
  debitedAt: string | null;
  tags: Tag[];
  createdBy: Person | null;
};

export type InMemoryAccountantOptions = {
  /** Accounts to start with, each belonging to its holder. */
  accounts?: AccountDetail[];
  /** Each belonging to an account, those of its transactions included. */
  tags?: StoredTag[];
  /** The users known to the application, with their verified email; others are named after their id. */
  people?: readonly (Person & { email?: string })[];
  /** The emails each account is shared with, in lower case. */
  shares?: readonly { accountId: string; email: string }[];
};

const toTag = ({ id, name, color }: StoredTag): Tag => ({ id, name, color });

/** Identifies the document that a person exports an account to. */
const documentKey = (accountId: string, userId: string) => `${accountId} ${userId}`;

/** The accounts kept in memory: behind the API's tests and the mocks of the web application. */
export function createInMemoryAccountant({
  accounts: initialAccounts = [],
  tags: initialTags = [],
  people = [],
  shares: initialShares = [],
}: InMemoryAccountantOptions = {}) {
  let accounts = structuredClone(initialAccounts);
  let tags = structuredClone(initialTags);
  let sequence = 0;
  const nextId = (prefix: string) => `${prefix}-${++sequence}`;
  let shares: StoredShare[] = initialShares.map((share) => ({ id: nextId('share'), ...share }));
  const sharesOf = (accountId: string) => shares.filter((share) => share.accountId === accountId);
  /** What the others see of a user. */
  const personOf = (user: User): Person => {
    const known = people.find(({ id }) => id === user.id);
    return known === undefined
      ? { id: user.id, name: user.id, image: null }
      : { id: known.id, name: known.name, image: known.image };
  };
  /** Who added a transaction, and when. */
  const authored = (user: User) => ({
    createdBy: personOf(user),
    createdAt: new Date().toISOString(),
  });
  const verified = people.flatMap(({ email, ...person }) =>
    email === undefined ? [] : [{ ...person, email }],
  );
  /** The other side of each transaction of a transfer, by id. */
  const counterparts = new Map<string, string>();
  let recurrences: StoredRecurrence[] = [];
  let cards: StoredCard[] = [];
  /** The accounts that each user placed, in their order, by user id. */
  const orders = new Map<string, readonly string[]>();
  /** The card that paid each transaction added by a phone, by id. */
  const paidWith = new Map<string, string>();
  /** The month that a recurrence added each of its transactions for, by id. */
  const occurrences = new Map<string, string>();
  /** The Google Sheets document of each account that each person exported. */
  const documents = new Map(
    initialAccounts
      .filter(({ hasExportDocument }) => hasExportDocument)
      .map(({ id, holder }) => [documentKey(id, holder.id), `document-of-${id}`]),
  );
  const locate = (transactionId: string | undefined) => {
    for (const account of accounts) {
      const transaction = account.transactions.find(({ id }) => id === transactionId);
      if (transaction !== undefined) {
        return { account, transaction };
      }
    }
    return undefined;
  };
  /** The card that a phone used, told to its owner only. */
  const cardPaymentOf = (transaction: Transaction, user: User) => {
    const card = cards.find(({ id }) => id === paidWith.get(transaction.id));
    return card === undefined
      ? transaction.cardPayment
      : {
          card: card.user.id === user.id ? { skin: card.skin, lastDigits: card.lastDigits } : null,
        };
  };
  const presentTransaction = (transaction: Transaction, user?: User): Transaction => {
    const other = locate(counterparts.get(transaction.id))?.account;
    return {
      ...transaction,
      transferAccount: other === undefined ? null : { id: other.id, name: other.name },
      cardPayment: user === undefined ? transaction.cardPayment : cardPaymentOf(transaction, user),
      // As they are now: renamed, or without those deleted.
      tags: sortTags(
        tags.filter(({ id }) => transaction.tags.some((tag) => tag.id === id)).map(toTag),
      ),
    };
  };
  const tagsOf = (accountId: string) => tags.filter((tag) => tag.accountId === accountId);
  const addTag = (accountId: string, body: TagBody): StoredTag => {
    const tag = { id: nextId('tag'), name: body.name, color: body.color, accountId };
    tags.push(tag);
    return tag;
  };
  const summarize = (tag: StoredTag): TagSummary => ({
    ...toTag(tag),
    // The other side of a transfer has the tags of its own account.
    transactionCount: accounts
      .flatMap(({ transactions }) => transactions)
      .filter(({ tags: own }) => own.some((other) => other.id === tag.id)).length,
  });
  /** The name and colour of each tag given, by id among the tags of `accountIds` or as it comes. */
  const describe = (
    accountIds: readonly (string | undefined)[],
    inputs: readonly TagInput[],
  ): TagBody[] =>
    inputs.flatMap((input) =>
      'id' in input
        ? tags
            .filter(({ id, accountId }) => id === input.id && accountIds.includes(accountId))
            .map(({ name, color }) => ({ name, color }))
        : [input],
    );
  /** The tags of an account with these names, whatever their case, creating the missing ones. */
  const resolveTags = (accountId: string, bodies: readonly TagBody[]): Tag[] => [
    ...new Set(
      bodies.map((body) => findTagByName(tagsOf(accountId), body.name) ?? addTag(accountId, body)),
    ),
  ];
  const present = (user: User, account: AccountDetail): AccountDetail =>
    structuredClone({
      ...account,
      ...presentSharing({
        user: { id: user.id, email: user.email ?? null },
        ownerId: account.holder.id,
        shares: sharesOf(account.id),
        people: verified,
      }),
      transactions: account.transactions.map((transaction) =>
        presentTransaction(transaction, user),
      ),
      hasExportDocument: documents.has(documentKey(account.id, user.id)),
    });
  const canAccess = (user: User, account: AccountDetail) =>
    account.holder.id === user.id || sharesOf(account.id).some(({ email }) => email === user.email);
  /** An account that the user reaches. */
  const find = (user: User, accountId: string) =>
    accounts.find((account) => account.id === accountId && canAccess(user, account));
  /** An account that the user owns. */
  const findOwned = (user: User, accountId: string) =>
    accounts.find(({ id, holder }) => id === accountId && holder.id === user.id);
  const presentCard = ({ id, skin, holderName, lastDigits, lastUsedAt }: StoredCard): Card => ({
    id,
    skin,
    holderName,
    lastDigits,
    lastUsedAt,
  });
  /** The cards that the user added to an account they reach. */
  const cardsOf = (user: User, accountId: string) =>
    find(user, accountId) === undefined
      ? []
      : cards.filter(
          (card) =>
            card.accountId === accountId && card.user.id === user.id && card.tokenHash !== null,
        );
  const findRecurrence = (user: User, recurrenceId: string) =>
    recurrences.find(
      ({ id, accountId }) => id === recurrenceId && find(user, accountId) !== undefined,
    );
  /** The id and name of an account, whoever holds it. */
  const refer = (accountId: string | null) => {
    const account = accounts.find(({ id }) => id === accountId);
    return account === undefined ? null : { id: account.id, name: account.name };
  };
  const presentRecurrence = (recurrence: StoredRecurrence): Recurrence =>
    structuredClone({
      id: recurrence.id,
      kind: recurrence.kind,
      account: refer(recurrence.accountId) ?? { id: recurrence.accountId, name: '' },
      destination: refer(recurrence.destinationAccountId),
      label: recurrence.label,
      incomeLabel: recurrence.incomeLabel,
      amount: recurrence.amount,
      day: recurrence.day,
      firstMonth: recurrence.firstMonth,
      lastMonth: recurrence.lastMonth,
      tags: sortTags(
        tags.filter(({ id }) => recurrence.tags.some((tag) => tag.id === id)).map(toTag),
      ),
    });
  /** Makes the transactions of recurrences that are gone ordinary ones. */
  /** What the members did to each account, latest first. */
  let activity: (ActivityEntry & { accountId: string })[] = [];
  const record = (user: User, accountId: string, change: ActivityChange) => {
    activity.unshift({
      id: nextId('activity'),
      accountId,
      actor: personOf(user),
      createdAt: new Date().toISOString(),
      change: structuredClone(change),
    });
  };
  const snapshotOf = (transaction: Transaction): TransactionSnapshot => {
    const { kind, label, amount, date, transferAccount } = presentTransaction(transaction);
    return { kind, label, amount, date, transferAccount: transferAccount?.name ?? null };
  };
  const stateOf = (transaction: Transaction) => ({
    ...snapshotOf(transaction),
    debitedAt: transaction.debitedAt,
    tags: presentTransaction(transaction).tags.map(({ name }) => name),
  });
  const recurrenceSnapshotOf = ({ kind, label, amount, day }: StoredRecurrence) => ({
    kind,
    label,
    amount,
    day,
  });
  const recurrenceStateOf = (recurrence: StoredRecurrence) => ({
    label: recurrence.label,
    incomeLabel: recurrence.incomeLabel,
    amount: recurrence.amount,
    day: recurrence.day,
    lastMonth: recurrence.lastMonth,
    tags: presentRecurrence(recurrence).tags.map(({ name }) => name),
  });
  /** Writes something about a recurrence in its account, and in the one a transfer goes to. */
  const recordRecurrence = (user: User, recurrence: StoredRecurrence, change: ActivityChange) => {
    for (const accountId of [recurrence.accountId, recurrence.destinationAccountId]) {
      if (accountId !== null) {
        record(user, accountId, change);
      }
    }
  };
  const forget = (recurrenceIds: readonly string[]) => {
    for (const transaction of accounts.flatMap(({ transactions }) => transactions)) {
      if (transaction.recurrenceId !== null && recurrenceIds.includes(transaction.recurrenceId)) {
        transaction.recurrenceId = null;
      }
    }
  };

  return {
    async listAccounts(user: User, today: string): Promise<AccountSummary[]> {
      const order = orders.get(user.id) ?? [];
      const placeOf = ({ id }: AccountDetail) =>
        order.includes(id) ? order.indexOf(id) : order.length;
      return accounts
        .filter((account) => canAccess(user, account))
        .toSorted((a, b) => placeOf(a) - placeOf(b))
        .map((account) => ({
          id: account.id,
          name: account.name,
          holder: account.holder,
          role: roleOf({ id: user.id, email: user.email ?? null }, account.holder.id),
          shared: sharesOf(account.id).length > 0,
          balance: balanceOn(account, balanceDay(today)),
          hasCards: cardsOf(user, account.id).length > 0,
        }));
    },

    async reorderAccounts(user: User, accountIds: readonly string[]): Promise<void> {
      orders.set(
        user.id,
        accountIds.filter((id) => find(user, id) !== undefined),
      );
    },

    async createAccount(
      user: User,
      { name, initialBalance, openingLabel, today }: AccountInput,
    ): Promise<AccountDetail> {
      const opening: Transaction = {
        id: nextId('transaction'),
        kind: initialBalance > 0 ? 'INCOME' : 'EXPENSE',
        label: openingLabel,
        amount: Math.abs(initialBalance),
        currency: 'EUR',
        date: today ?? new Date().toISOString().slice(0, 10),
        transferAccount: null,
        recurrenceId: null,
        tags: [],
        opening: true,
        debitedAt: new Date().toISOString(),
        cardPayment: null,
        ...authored(user),
      };
      const account: AccountDetail = {
        id: nextId('account'),
        name,
        holder: personOf(user),
        role: 'owner',
        shared: false,
        members: [],
        transactions: initialBalance === 0 ? [] : [opening],
        hasExportDocument: false,
      };
      accounts.push(account);
      record(user, account.id, { kind: 'ACCOUNT_CREATED', name: account.name });
      return structuredClone(account);
    },

    async getAccount(user: User, accountId: string): Promise<AccountDetail | null> {
      const account = find(user, accountId);
      return account === undefined ? null : present(user, account);
    },

    async updateAccount(
      user: User,
      accountId: string,
      input: AccountUpdate,
    ): Promise<AccountDetail | null> {
      const account = find(user, accountId);
      if (account === undefined) {
        return null;
      }
      if (account.name !== input.name) {
        record(user, accountId, {
          kind: 'ACCOUNT_CHANGED',
          name: { from: account.name, to: input.name },
        });
      }
      return present(user, Object.assign(account, input));
    },

    async deleteAccount(user: User, accountId: string): Promise<boolean> {
      const account = findOwned(user, accountId);
      if (account === undefined) {
        return false;
      }
      accounts = accounts.filter((other) => other !== account);
      shares = shares.filter((share) => share.accountId !== accountId);
      cards = cards.filter((card) => card.accountId !== accountId);
      activity = activity.filter((entry) => entry.accountId !== accountId);
      const gone = recurrences.filter(
        (recurrence) =>
          recurrence.accountId === accountId || recurrence.destinationAccountId === accountId,
      );
      recurrences = recurrences.filter((recurrence) => !gone.includes(recurrence));
      forget(gone.map(({ id }) => id));
      return true;
    },

    async shareAccount(
      user: User,
      accountId: string,
      emails: readonly string[],
    ): Promise<AccountDetail | ShareRefusal | null> {
      const account = findOwned(user, accountId);
      if (account === undefined) {
        return null;
      }
      if (typeof user.email === 'string' && emails.includes(user.email)) {
        return 'OWN_EMAIL';
      }
      const added = [...new Set(emails)].filter(
        (email) => !sharesOf(accountId).some((share) => share.email === email),
      );
      if (sharesOf(accountId).length + added.length > SHARE_MAX_MEMBERS) {
        return 'TOO_MANY_MEMBERS';
      }
      for (const email of added) {
        shares.push({ id: nextId('share'), accountId, email });
        record(user, accountId, { kind: 'MEMBER_INVITED', member: { email, person: null } });
      }
      return present(user, account);
    },

    async removeAccountShare(
      user: User,
      accountId: string,
      shareId: string,
    ): Promise<AccountDetail | null> {
      const account = findOwned(user, accountId);
      const share = sharesOf(accountId).find(({ id }) => id === shareId);
      if (account === undefined || share === undefined) {
        return null;
      }
      shares = shares.filter((other) => other !== share);
      record(user, accountId, {
        kind: 'MEMBER_REMOVED',
        member: { email: share.email, person: null },
      });
      return present(user, account);
    },

    async leaveAccount(user: User, accountId: string): Promise<boolean> {
      const share = sharesOf(accountId).find(({ email }) => email === user.email);
      if (share === undefined) {
        return false;
      }
      shares = shares.filter((other) => other !== share);
      record(user, accountId, { kind: 'MEMBER_LEFT' });
      return true;
    },

    async recordExport(user: User, accountId: string, months: readonly string[]): Promise<void> {
      if (find(user, accountId) !== undefined) {
        record(user, accountId, { kind: 'ACCOUNT_EXPORTED', months: [...months] });
      }
    },

    async listActivity(
      user: User,
      accountId: string,
      { cursor, limit }: { cursor?: { date: Date; id: string } | undefined; limit: number },
    ): Promise<ActivityPage | null> {
      const account = find(user, accountId);
      if (account === undefined) {
        return null;
      }
      const all = activity.filter((entry) => entry.accountId === accountId);
      const start = cursor === undefined ? 0 : all.findIndex(({ id }) => id === cursor.id) + 1;
      const page = all.slice(start, start + limit);
      const last = page.at(-1);
      const isOwner = account.holder.id === user.id;
      return structuredClone({
        items: page.map(({ accountId: _accountId, ...entry }) => {
          if (!('member' in entry.change)) {
            return entry;
          }
          const { email } = entry.change.member;
          const found = verified.find((person) => person.email === email);
          return {
            ...entry,
            change: {
              ...entry.change,
              member: {
                email: isOwner ? email : null,
                person:
                  found === undefined
                    ? null
                    : { id: found.id, name: found.name, image: found.image },
              },
            },
          };
        }),
        nextCursor:
          start + limit < all.length && last !== undefined
            ? btoa(JSON.stringify({ date: last.createdAt, id: last.id }))
            : null,
      });
    },

    async getExportDocument(
      user: User,
      accountId: string,
    ): Promise<{ spreadsheetId: string | null } | null> {
      return find(user, accountId) === undefined
        ? null
        : { spreadsheetId: documents.get(documentKey(accountId, user.id)) ?? null };
    },

    async setExportDocument(user: User, accountId: string, spreadsheetId: string): Promise<void> {
      if (find(user, accountId) !== undefined) {
        documents.set(documentKey(accountId, user.id), spreadsheetId);
      }
    },

    async addTransaction(
      user: User,
      accountId: string,
      body: TransactionBody,
      cardId?: string,
    ): Promise<Transaction | null> {
      const account = find(user, accountId);
      if (account === undefined) {
        return null;
      }
      const transaction: Transaction = {
        id: nextId('transaction'),
        currency: 'EUR',
        transferAccount: null,
        recurrenceId: null,
        opening: false,
        cardPayment: null,
        ...authored(user),
        ...body,
        debitedAt: body.debitedAt ?? null,
        tags: resolveTags(accountId, describe([accountId], body.tags)),
      };
      account.transactions = sort([transaction, ...account.transactions]);
      const card = cards.find(({ id }) => id === cardId);
      if (card !== undefined) {
        paidWith.set(transaction.id, card.id);
        card.lastUsedAt = transaction.createdAt;
      }
      record(user, accountId, { kind: 'TRANSACTION_ADDED', transaction: snapshotOf(transaction) });
      return presentTransaction(transaction, user);
    },

    async transfer(user: User, body: TransferBody): Promise<boolean> {
      const source = find(user, body.sourceAccountId);
      const destination = find(user, body.destinationAccountId);
      if (source === undefined || destination === undefined) {
        return false;
      }
      const { amount, date, debitedAt = new Date().toISOString() } = body;
      const named = describe([source.id, destination.id], body.tags);
      const add = (account: AccountDetail, kind: TransactionKind, label: string) => {
        const id = nextId('transaction');
        account.transactions = sort([
          {
            id,
            kind,
            label,
            amount,
            currency: 'EUR',
            date,
            transferAccount: null,
            recurrenceId: null,
            opening: false,
            debitedAt,
            cardPayment: null,
            tags: resolveTags(account.id, named),
            ...authored(user),
          },
          ...account.transactions,
        ]);
        return id;
      };
      const expense = add(source, 'EXPENSE', body.expenseLabel);
      const income = add(destination, 'INCOME', body.incomeLabel);
      counterparts.set(expense, income).set(income, expense);
      for (const id of [expense, income]) {
        const side = locate(id);
        if (side !== undefined) {
          record(user, side.account.id, {
            kind: 'TRANSACTION_ADDED',
            transaction: snapshotOf(side.transaction),
          });
        }
      }
      return true;
    },

    async updateTransaction(
      user: User,
      accountId: string,
      transactionId: string,
      body: TransactionBody,
    ): Promise<Transaction | null> {
      const account = find(user, accountId);
      // The opening transaction never changes.
      const transaction = account?.transactions.find(
        ({ id, opening }) => id === transactionId && !opening,
      );
      if (account === undefined || transaction === undefined) {
        return null;
      }
      const other = locate(counterparts.get(transactionId));
      const sides = [{ account, transaction }, ...(other === undefined ? [] : [other])];
      const before = sides.map((side) => stateOf(side.transaction));
      const named = describe([account.id, other?.account.id], body.tags);
      const { debitedAt = transaction.debitedAt } = body;
      Object.assign(transaction, body, { debitedAt, tags: resolveTags(account.id, named) });
      account.transactions = sort(account.transactions);
      if (other !== undefined) {
        const { kind, amount, date } = body;
        Object.assign(other.transaction, {
          kind: oppositeKind(kind),
          amount,
          date,
          debitedAt,
          tags: resolveTags(other.account.id, named),
        });
        other.account.transactions = sort(other.account.transactions);
      }
      sides.forEach((side, index) => {
        const previous = before[index];
        const changes =
          previous === undefined ? null : transactionChanges(previous, stateOf(side.transaction));
        if (changes !== null) {
          record(user, side.account.id, {
            kind: 'TRANSACTION_CHANGED',
            transaction: snapshotOf(side.transaction),
            changes,
          });
        }
      });
      return presentTransaction(transaction, user);
    },

    async deleteTransaction(
      user: User,
      accountId: string,
      transactionId: string,
    ): Promise<boolean> {
      const account = find(user, accountId);
      // The opening transaction stays.
      if (
        account === undefined ||
        !account.transactions.some(({ id, opening }) => id === transactionId && !opening)
      ) {
        return false;
      }
      const other = locate(counterparts.get(transactionId));
      for (const side of [locate(transactionId), other]) {
        if (side !== undefined) {
          record(user, side.account.id, {
            kind: 'TRANSACTION_DELETED',
            transaction: snapshotOf(side.transaction),
          });
        }
      }
      account.transactions = account.transactions.filter(({ id }) => id !== transactionId);
      if (other !== undefined) {
        other.account.transactions = other.account.transactions.filter(
          (transaction) => transaction !== other.transaction,
        );
      }
      return true;
    },

    async catchUp(user: User, through: string): Promise<void> {
      for (const recurrence of recurrences) {
        const account = find(user, recurrence.accountId);
        if (account === undefined) {
          continue;
        }
        const months = monthsDue(recurrence, through);
        if (recurrence.generatedThrough === null || recurrence.generatedThrough < through) {
          recurrence.generatedThrough = through;
        }
        for (const month of months) {
          const date = occurrenceDay(month, recurrence.day);
          const debitedAt = occurrenceDebitedAt(recurrence, month, new Date().toISOString());
          const add = (into: AccountDetail, kind: TransactionKind, label: string) => {
            const id = nextId('transaction');
            into.transactions = sort([
              {
                id,
                kind,
                label,
                amount: recurrence.amount,
                currency: 'EUR',
                date,
                transferAccount: null,
                recurrenceId: recurrence.id,
                opening: false,
                debitedAt,
                cardPayment: null,
                createdBy: recurrence.createdBy,
                createdAt: new Date().toISOString(),
                // Those of the account, for the other side of a transfer.
                tags: resolveTags(
                  into.id,
                  recurrence.tags.map(({ name, color }) => ({ name, color })),
                ),
              },
              ...into.transactions,
            ]);
            occurrences.set(id, month);
            return id;
          };
          const destination =
            recurrence.destinationAccountId === null
              ? undefined
              : find(user, recurrence.destinationAccountId);
          if (recurrence.kind === 'TRANSFER' && destination !== undefined) {
            const expense = add(account, 'EXPENSE', recurrence.label);
            const income = add(destination, 'INCOME', recurrence.incomeLabel ?? recurrence.label);
            counterparts.set(expense, income).set(income, expense);
          } else {
            add(account, recurrence.kind === 'INCOME' ? 'INCOME' : 'EXPENSE', recurrence.label);
          }
        }
      }
    },

    async listRecurrences(user: User, accountId: string): Promise<Recurrence[] | null> {
      if (find(user, accountId) === undefined) {
        return null;
      }
      return recurrences
        .filter(
          (recurrence) =>
            find(user, recurrence.accountId) !== undefined &&
            (recurrence.accountId === accountId || recurrence.destinationAccountId === accountId),
        )
        .toSorted((a, b) => a.day - b.day || a.label.localeCompare(b.label))
        .map(presentRecurrence);
    },

    async createRecurrence(
      user: User,
      accountId: string,
      body: RecurrenceBody,
    ): Promise<Recurrence | null> {
      const destinationAccountId = body.kind === 'TRANSFER' ? body.destinationAccountId : null;
      if (
        find(user, accountId) === undefined ||
        (destinationAccountId !== null && find(user, destinationAccountId) === undefined)
      ) {
        return null;
      }
      const recurrence: StoredRecurrence = {
        id: nextId('recurrence'),
        kind: body.kind,
        accountId,
        destinationAccountId,
        label: body.kind === 'TRANSFER' ? body.expenseLabel : body.label,
        incomeLabel: body.kind === 'TRANSFER' ? body.incomeLabel : null,
        amount: body.amount,
        day: dayOfMonth(body.firstDate),
        firstMonth: monthOfDay(body.firstDate),
        lastMonth: body.lastMonth,
        generatedThrough: null,
        debitedAt:
          body.debitedAt === undefined && body.kind === 'TRANSFER'
            ? new Date().toISOString()
            : (body.debitedAt ?? null),
        createdBy: personOf(user),
        tags: resolveTags(
          accountId,
          describe([accountId, destinationAccountId ?? undefined], body.tags),
        ),
      };
      recurrences.push(recurrence);
      recordRecurrence(user, recurrence, {
        kind: 'RECURRENCE_CREATED',
        recurrence: recurrenceSnapshotOf(recurrence),
      });
      return presentRecurrence(recurrence);
    },

    async updateRecurrence(
      user: User,
      recurrenceId: string,
      { today, tags: inputs, ...body }: RecurrenceUpdate,
    ): Promise<Recurrence | 'INVALID' | null> {
      const recurrence = findRecurrence(user, recurrenceId);
      if (recurrence === undefined) {
        return null;
      }
      if (body.lastMonth !== null && body.lastMonth < recurrence.firstMonth) {
        return 'INVALID';
      }
      const isTransfer = recurrence.kind === 'TRANSFER';
      const { lastMonth, generatedThrough } = recurrence;
      if (lastMonth !== null && generatedThrough !== null && generatedThrough > lastMonth) {
        recurrence.generatedThrough = lastMonth;
      }
      const named = describe(
        [recurrence.accountId, recurrence.destinationAccountId ?? undefined],
        inputs,
      );
      const tagged = resolveTags(recurrence.accountId, named);
      const before = recurrenceStateOf(recurrence);
      Object.assign(recurrence, {
        label: body.label,
        ...(isTransfer && body.incomeLabel !== undefined ? { incomeLabel: body.incomeLabel } : {}),
        amount: body.amount,
        day: body.day,
        lastMonth: body.lastMonth,
        tags: tagged,
      });
      for (const account of accounts) {
        const upcoming = account.transactions.filter(
          (transaction) => transaction.recurrenceId === recurrenceId && transaction.date > today,
        );
        for (const transaction of upcoming) {
          const month = occurrences.get(transaction.id) ?? monthOfDay(transaction.date);
          if (body.lastMonth !== null && month > body.lastMonth) {
            account.transactions = account.transactions.filter((other) => other !== transaction);
            continue;
          }
          const day = occurrenceDay(month, body.day);
          Object.assign(transaction, {
            // The income of a transfer is in the account it goes to.
            label:
              account.id === recurrence.accountId
                ? recurrence.label
                : (recurrence.incomeLabel ?? recurrence.label),
            amount: body.amount,
            ...(day > today ? { date: day } : {}),
            tags: resolveTags(account.id, named),
          });
        }
        account.transactions = sort(account.transactions);
      }
      const changes = recurrenceChanges(before, recurrenceStateOf(recurrence));
      if (changes !== null) {
        recordRecurrence(user, recurrence, {
          kind: 'RECURRENCE_CHANGED',
          recurrence: recurrenceSnapshotOf(recurrence),
          changes,
        });
      }
      return presentRecurrence(recurrence);
    },

    async stopRecurrence(user: User, recurrenceId: string, today: string): Promise<boolean> {
      const recurrence = findRecurrence(user, recurrenceId);
      if (recurrence === undefined) {
        return false;
      }
      for (const account of accounts) {
        account.transactions = account.transactions.filter(
          ({ recurrenceId: own, date }) => own !== recurrenceId || date <= today,
        );
      }
      recordRecurrence(user, recurrence, {
        kind: 'RECURRENCE_STOPPED',
        recurrence: recurrenceSnapshotOf(recurrence),
      });
      recurrences = recurrences.filter((other) => other !== recurrence);
      forget([recurrenceId]);
      return true;
    },

    async listTags(user: User, accountId: string): Promise<TagSummary[] | null> {
      return find(user, accountId) === undefined
        ? null
        : sortTags(tagsOf(accountId)).map(summarize);
    },

    async createTag(
      user: User,
      accountId: string,
      body: TagBody,
    ): Promise<TagSummary | 'TAKEN' | null> {
      if (find(user, accountId) === undefined) {
        return null;
      }
      if (findTagByName(tagsOf(accountId), body.name) !== undefined) {
        return 'TAKEN';
      }
      const tag = addTag(accountId, body);
      record(user, accountId, { kind: 'TAG_CREATED', tag: { name: tag.name, color: tag.color } });
      return summarize(tag);
    },

    async updateTag(
      user: User,
      accountId: string,
      tagId: string,
      body: TagBody,
    ): Promise<TagSummary | 'TAKEN' | null> {
      const tag =
        find(user, accountId) === undefined
          ? undefined
          : tagsOf(accountId).find(({ id }) => id === tagId);
      if (tag === undefined) {
        return null;
      }
      const homonym = findTagByName(tagsOf(accountId), body.name);
      if (homonym !== undefined && homonym !== tag) {
        return 'TAKEN';
      }
      const previous = { name: tag.name, color: tag.color };
      Object.assign(tag, body);
      if (previous.name !== tag.name || previous.color !== tag.color) {
        record(user, accountId, {
          kind: 'TAG_CHANGED',
          tag: { name: tag.name, color: tag.color },
          previous,
        });
      }
      return summarize(tag);
    },

    async deleteTag(user: User, accountId: string, tagId: string): Promise<boolean> {
      const tag =
        find(user, accountId) === undefined
          ? undefined
          : tagsOf(accountId).find(({ id }) => id === tagId);
      if (tag === undefined) {
        return false;
      }
      tags = tags.filter((other) => other !== tag);
      record(user, accountId, { kind: 'TAG_DELETED', tag: { name: tag.name, color: tag.color } });
      return true;
    },

    async listCards(user: User, accountId: string): Promise<Card[] | null> {
      return find(user, accountId) === undefined ? null : cardsOf(user, accountId).map(presentCard);
    },

    async createCard(
      user: User,
      accountId: string,
      body: CardBody,
      tokenHash: string,
    ): Promise<Card | null> {
      if (find(user, accountId) === undefined) {
        return null;
      }
      const card = { id: nextId('card'), ...body, lastUsedAt: null, accountId, user, tokenHash };
      cards.push(card);
      return presentCard(card);
    },

    async updateCard(
      user: User,
      accountId: string,
      cardId: string,
      body: CardBody,
    ): Promise<Card | null> {
      const card = cardsOf(user, accountId).find(({ id }) => id === cardId);
      return card === undefined ? null : presentCard(Object.assign(card, body));
    },

    async deleteCard(user: User, accountId: string, cardId: string): Promise<boolean> {
      const card = cardsOf(user, accountId).find(({ id }) => id === cardId);
      if (card === undefined) {
        return false;
      }
      card.tokenHash = null;
      return true;
    },

    async findCardByTokenHash(tokenHash: string) {
      const card = cards.find((other) => other.tokenHash === tokenHash);
      const account = refer(card?.accountId ?? null);
      return card === undefined || account === null
        ? null
        : {
            id: card.id,
            lastDigits: card.lastDigits,
            account,
            user: { id: card.user.id, email: card.user.email ?? null },
          };
    },

    async hasCardPayment(
      cardId: string,
      { label, amount }: { label: string; amount: number },
      since: Date,
    ): Promise<boolean> {
      return accounts
        .flatMap(({ transactions }) => transactions)
        .some(
          (transaction) =>
            paidWith.get(transaction.id) === cardId &&
            transaction.label === label &&
            transaction.amount === amount &&
            new Date(transaction.createdAt) >= since,
        );
    },

    async getAudience({
      accountIds = [],
      transactionId,
      recurrenceId,
    }: {
      accountIds?: readonly string[];
      transactionId?: string;
      recurrenceId?: string;
    }) {
      const ids = new Set(accountIds);
      const located = locate(transactionId);
      if (located !== undefined) {
        ids.add(located.account.id);
        const other = locate(counterparts.get(located.transaction.id));
        if (other !== undefined) {
          ids.add(other.account.id);
        }
      }
      const recurrence = recurrences.find(({ id }) => id === recurrenceId);
      if (recurrence !== undefined) {
        ids.add(recurrence.accountId);
        if (recurrence.destinationAccountId !== null) {
          ids.add(recurrence.destinationAccountId);
        }
      }
      return accounts
        .filter(({ id }) => ids.has(id))
        .map(({ id, holder }) => ({
          accountId: id,
          ownerId: holder.id,
          emails: sharesOf(id).map(({ email }) => email),
        }));
    },
  };
}
