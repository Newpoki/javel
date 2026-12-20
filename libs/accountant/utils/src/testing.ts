import type { Person } from '@javel/shared-utils/sharing';

import { balanceOn, oppositeKind } from './lib/balance.ts';
import type {
  AccountDetail,
  AccountInput,
  AccountSummary,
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
  type RecurrenceMonths,
} from './lib/recurrences.ts';
import { findTagByName, sortTags } from './lib/tags.ts';

/** In Node.js and browsers alike, whose types this library does without. */
declare function structuredClone<T>(value: T): T;

/** Latest first; those of a day from the last one added. */
const sort = (transactions: Transaction[]) =>
  transactions.toSorted((a, b) => (a.date === b.date ? 0 : a.date < b.date ? 1 : -1));

type StoredTag = Tag & { accountId: string };

type StoredRecurrence = RecurrenceMonths & {
  id: string;
  kind: RecurrenceKind;
  accountId: string;
  destinationAccountId: string | null;
  label: string;
  incomeLabel: string | null;
  amount: number;
  day: number;
  tags: Tag[];
};

export type InMemoryAccountantOptions = {
  /** Accounts to start with, each belonging to its holder. */
  accounts?: AccountDetail[];
  /** Each belonging to an account, those of its transactions included. */
  tags?: StoredTag[];
  /** The users known to the application; others are named after their id. */
  people?: readonly Person[];
};

const toTag = ({ id, name, color }: StoredTag): Tag => ({ id, name, color });

/** Identifies the document that a person exports an account to. */
const documentKey = (accountId: string, userId: string) => `${accountId} ${userId}`;

/** The accounts kept in memory: behind the API's tests and the mocks of the web application. */
export function createInMemoryAccountant({
  accounts: initialAccounts = [],
  tags: initialTags = [],
  people = [],
}: InMemoryAccountantOptions = {}) {
  let accounts = structuredClone(initialAccounts);
  let tags = structuredClone(initialTags);
  let sequence = 0;
  const nextId = (prefix: string) => `${prefix}-${++sequence}`;
  /** The other side of each transaction of a transfer, by id. */
  const counterparts = new Map<string, string>();
  let recurrences: StoredRecurrence[] = [];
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
  const presentTransaction = (transaction: Transaction): Transaction => {
    const other = locate(counterparts.get(transaction.id))?.account;
    return {
      ...transaction,
      transferAccount: other === undefined ? null : { id: other.id, name: other.name },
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
  const present = (user: { id: string }, account: AccountDetail): AccountDetail =>
    structuredClone({
      ...account,
      transactions: account.transactions.map(presentTransaction),
      hasExportDocument: documents.has(documentKey(account.id, user.id)),
    });
  const find = (user: { id: string }, accountId: string) =>
    accounts.find(({ id, holder }) => id === accountId && holder.id === user.id);
  const findRecurrence = (user: { id: string }, recurrenceId: string) =>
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
      amount: recurrence.amount,
      day: recurrence.day,
      firstMonth: recurrence.firstMonth,
      lastMonth: recurrence.lastMonth,
      tags: sortTags(
        tags.filter(({ id }) => recurrence.tags.some((tag) => tag.id === id)).map(toTag),
      ),
    });
  /** Makes the transactions of recurrences that are gone ordinary ones. */
  const forget = (recurrenceIds: readonly string[]) => {
    for (const transaction of accounts.flatMap(({ transactions }) => transactions)) {
      if (transaction.recurrenceId !== null && recurrenceIds.includes(transaction.recurrenceId)) {
        transaction.recurrenceId = null;
      }
    }
  };

  return {
    async listAccounts(user: { id: string }, today: string): Promise<AccountSummary[]> {
      return accounts
        .filter(({ holder }) => holder.id === user.id)
        .map((account) => ({
          id: account.id,
          name: account.name,
          holder: account.holder,
          balance: balanceOn(account, today),
        }));
    },

    async createAccount(user: { id: string }, input: AccountInput): Promise<AccountDetail> {
      const account: AccountDetail = {
        id: nextId('account'),
        ...input,
        holder: people.find(({ id }) => id === user.id) ?? {
          id: user.id,
          name: user.id,
          image: null,
        },
        transactions: [],
        hasExportDocument: false,
      };
      accounts.push(account);
      return structuredClone(account);
    },

    async getAccount(user: { id: string }, accountId: string): Promise<AccountDetail | null> {
      const account = find(user, accountId);
      return account === undefined ? null : present(user, account);
    },

    async updateAccount(
      user: { id: string },
      accountId: string,
      input: AccountInput,
    ): Promise<AccountDetail | null> {
      const account = find(user, accountId);
      return account === undefined ? null : present(user, Object.assign(account, input));
    },

    async deleteAccount(user: { id: string }, accountId: string): Promise<boolean> {
      const account = find(user, accountId);
      if (account === undefined) {
        return false;
      }
      accounts = accounts.filter((other) => other !== account);
      const gone = recurrences.filter(
        (recurrence) =>
          recurrence.accountId === accountId || recurrence.destinationAccountId === accountId,
      );
      recurrences = recurrences.filter((recurrence) => !gone.includes(recurrence));
      forget(gone.map(({ id }) => id));
      return true;
    },

    async getExportDocument(
      user: { id: string },
      accountId: string,
    ): Promise<{ spreadsheetId: string | null } | null> {
      return find(user, accountId) === undefined
        ? null
        : { spreadsheetId: documents.get(documentKey(accountId, user.id)) ?? null };
    },

    async setExportDocument(
      user: { id: string },
      accountId: string,
      spreadsheetId: string,
    ): Promise<void> {
      if (find(user, accountId) !== undefined) {
        documents.set(documentKey(accountId, user.id), spreadsheetId);
      }
    },

    async addTransaction(
      user: { id: string },
      accountId: string,
      body: TransactionBody,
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
        ...body,
        tags: resolveTags(accountId, describe([accountId], body.tags)),
      };
      account.transactions = sort([transaction, ...account.transactions]);
      return presentTransaction(transaction);
    },

    async transfer(user: { id: string }, body: TransferBody): Promise<boolean> {
      const source = find(user, body.sourceAccountId);
      const destination = find(user, body.destinationAccountId);
      if (source === undefined || destination === undefined) {
        return false;
      }
      const { amount, date } = body;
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
            tags: resolveTags(account.id, named),
          },
          ...account.transactions,
        ]);
        return id;
      };
      const expense = add(source, 'EXPENSE', body.expenseLabel);
      const income = add(destination, 'INCOME', body.incomeLabel);
      counterparts.set(expense, income).set(income, expense);
      return true;
    },

    async updateTransaction(
      user: { id: string },
      accountId: string,
      transactionId: string,
      body: TransactionBody,
    ): Promise<Transaction | null> {
      const account = find(user, accountId);
      const transaction = account?.transactions.find(({ id }) => id === transactionId);
      if (account === undefined || transaction === undefined) {
        return null;
      }
      const other = locate(counterparts.get(transactionId));
      const named = describe([account.id, other?.account.id], body.tags);
      Object.assign(transaction, body, { tags: resolveTags(account.id, named) });
      account.transactions = sort(account.transactions);
      if (other !== undefined) {
        const { kind, amount, date } = body;
        Object.assign(other.transaction, {
          kind: oppositeKind(kind),
          amount,
          date,
          tags: resolveTags(other.account.id, named),
        });
        other.account.transactions = sort(other.account.transactions);
      }
      return presentTransaction(transaction);
    },

    async deleteTransaction(
      user: { id: string },
      accountId: string,
      transactionId: string,
    ): Promise<boolean> {
      const account = find(user, accountId);
      if (account?.transactions.some(({ id }) => id === transactionId) !== true) {
        return false;
      }
      const other = locate(counterparts.get(transactionId));
      account.transactions = account.transactions.filter(({ id }) => id !== transactionId);
      if (other !== undefined) {
        other.account.transactions = other.account.transactions.filter(
          (transaction) => transaction !== other.transaction,
        );
      }
      return true;
    },

    async catchUp(user: { id: string }, through: string): Promise<void> {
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

    async listRecurrences(user: { id: string }, accountId: string): Promise<Recurrence[] | null> {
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
      user: { id: string },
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
        tags: resolveTags(
          accountId,
          describe([accountId, destinationAccountId ?? undefined], body.tags),
        ),
      };
      recurrences.push(recurrence);
      return presentRecurrence(recurrence);
    },

    async updateRecurrence(
      user: { id: string },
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
      Object.assign(recurrence, {
        ...(isTransfer ? {} : { label: body.label }),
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
            ...(isTransfer ? {} : { label: body.label }),
            amount: body.amount,
            ...(day > today ? { date: day } : {}),
            tags: resolveTags(account.id, named),
          });
        }
        account.transactions = sort(account.transactions);
      }
      return presentRecurrence(recurrence);
    },

    async stopRecurrence(
      user: { id: string },
      recurrenceId: string,
      today: string,
    ): Promise<boolean> {
      const recurrence = findRecurrence(user, recurrenceId);
      if (recurrence === undefined) {
        return false;
      }
      for (const account of accounts) {
        account.transactions = account.transactions.filter(
          ({ recurrenceId: own, date }) => own !== recurrenceId || date <= today,
        );
      }
      recurrences = recurrences.filter((other) => other !== recurrence);
      forget([recurrenceId]);
      return true;
    },

    async listTags(user: { id: string }, accountId: string): Promise<TagSummary[] | null> {
      return find(user, accountId) === undefined
        ? null
        : sortTags(tagsOf(accountId)).map(summarize);
    },

    async createTag(
      user: { id: string },
      accountId: string,
      body: TagBody,
    ): Promise<TagSummary | 'TAKEN' | null> {
      if (find(user, accountId) === undefined) {
        return null;
      }
      return findTagByName(tagsOf(accountId), body.name) === undefined
        ? summarize(addTag(accountId, body))
        : 'TAKEN';
    },

    async updateTag(
      user: { id: string },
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
      return homonym === undefined || homonym === tag
        ? summarize(Object.assign(tag, body))
        : 'TAKEN';
    },

    async deleteTag(user: { id: string }, accountId: string, tagId: string): Promise<boolean> {
      const tag =
        find(user, accountId) === undefined
          ? undefined
          : tagsOf(accountId).find(({ id }) => id === tagId);
      tags = tags.filter((other) => other !== tag);
      return tag !== undefined;
    },
  };
}
