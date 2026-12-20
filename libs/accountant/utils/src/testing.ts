import type { Person } from '@javel/shared-utils/sharing';

import { balanceOn, oppositeKind } from './lib/balance.ts';
import type {
  AccountDetail,
  AccountInput,
  AccountSummary,
  Tag,
  TagBody,
  TagInput,
  TagSummary,
  Transaction,
  TransactionBody,
  TransactionKind,
  TransferBody,
} from './lib/contract.ts';
import { findTagByName, sortTags } from './lib/tags.ts';

/** In Node.js and browsers alike, whose types this library does without. */
declare function structuredClone<T>(value: T): T;

/** Latest first; those of a day from the last one added. */
const sort = (transactions: Transaction[]) =>
  transactions.toSorted((a, b) => (a.date === b.date ? 0 : a.date < b.date ? 1 : -1));

type StoredTag = Tag & { ownerId: string };

export type InMemoryAccountantOptions = {
  /** Accounts to start with, each belonging to its holder. */
  accounts?: AccountDetail[];
  /** Those of its transactions included. */
  tags?: StoredTag[];
  /** The users known to the application; others are named after their id. */
  people?: readonly Person[];
};

const toTag = ({ id, name, color }: StoredTag): Tag => ({ id, name, color });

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
  /** The Google Sheets document of each account already exported, by id. */
  const documents = new Map(
    initialAccounts
      .filter(({ hasExportDocument }) => hasExportDocument)
      .map(({ id }) => [id, `document-of-${id}`]),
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
  const tagsOf = (user: { id: string }) => tags.filter(({ ownerId }) => ownerId === user.id);
  const addTag = (user: { id: string }, body: TagBody): StoredTag => {
    const tag = { id: nextId('tag'), name: body.name, color: body.color, ownerId: user.id };
    tags.push(tag);
    return tag;
  };
  const summarize = (tag: StoredTag): TagSummary => ({
    ...toTag(tag),
    transactionCount: accounts
      .flatMap(({ transactions }) => transactions)
      .filter(
        ({ id, kind, tags: own }) =>
          own.some((other) => other.id === tag.id) &&
          // Both sides of a transfer count as one.
          (kind === 'EXPENSE' || locate(counterparts.get(id)) === undefined),
      ).length,
  });
  /** The tags given to a transaction, creating the new ones. */
  const resolveTags = (user: { id: string }, inputs: readonly TagInput[]): Tag[] => [
    ...new Set(
      inputs.flatMap((input) =>
        'id' in input
          ? tagsOf(user).filter(({ id }) => id === input.id)
          : [findTagByName(tagsOf(user), input.name) ?? addTag(user, input)],
      ),
    ),
  ];
  const present = (account: AccountDetail): AccountDetail =>
    structuredClone({
      ...account,
      transactions: account.transactions.map(presentTransaction),
      hasExportDocument: documents.has(account.id),
    });
  const find = (user: { id: string }, accountId: string) =>
    accounts.find(({ id, holder }) => id === accountId && holder.id === user.id);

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
      return account === undefined ? null : present(account);
    },

    async updateAccount(
      user: { id: string },
      accountId: string,
      input: AccountInput,
    ): Promise<AccountDetail | null> {
      const account = find(user, accountId);
      return account === undefined ? null : present(Object.assign(account, input));
    },

    async deleteAccount(user: { id: string }, accountId: string): Promise<boolean> {
      const account = find(user, accountId);
      accounts = accounts.filter((other) => other !== account);
      return account !== undefined;
    },

    async getExportDocument(
      user: { id: string },
      accountId: string,
    ): Promise<{ spreadsheetId: string | null } | null> {
      return find(user, accountId) === undefined
        ? null
        : { spreadsheetId: documents.get(accountId) ?? null };
    },

    async setExportDocument(
      user: { id: string },
      accountId: string,
      spreadsheetId: string,
    ): Promise<void> {
      if (find(user, accountId) !== undefined) {
        documents.set(accountId, spreadsheetId);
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
        tags: resolveTags(user, body.tags),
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
      const shared = resolveTags(user, body.tags);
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
            tags: shared,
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
      const shared = resolveTags(user, body.tags);
      Object.assign(transaction, body, { tags: shared });
      account.transactions = sort(account.transactions);
      const other = locate(counterparts.get(transactionId));
      if (other !== undefined) {
        const { kind, amount, date } = body;
        Object.assign(other.transaction, { kind: oppositeKind(kind), amount, date, tags: shared });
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

    async listTags(user: { id: string }): Promise<TagSummary[]> {
      return sortTags(tagsOf(user)).map(summarize);
    },

    async createTag(user: { id: string }, body: TagBody): Promise<TagSummary | 'TAKEN'> {
      return findTagByName(tagsOf(user), body.name) === undefined
        ? summarize(addTag(user, body))
        : 'TAKEN';
    },

    async updateTag(
      user: { id: string },
      tagId: string,
      body: TagBody,
    ): Promise<TagSummary | 'TAKEN' | null> {
      const tag = tagsOf(user).find(({ id }) => id === tagId);
      if (tag === undefined) {
        return null;
      }
      const homonym = findTagByName(tagsOf(user), body.name);
      return homonym === undefined || homonym === tag
        ? summarize(Object.assign(tag, body))
        : 'TAKEN';
    },

    async deleteTag(user: { id: string }, tagId: string): Promise<boolean> {
      const tag = tagsOf(user).find(({ id }) => id === tagId);
      tags = tags.filter((other) => other !== tag);
      return tag !== undefined;
    },
  };
}
