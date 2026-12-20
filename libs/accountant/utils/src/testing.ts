import type { Person } from '@javel/shared-utils/sharing';

import { balanceOn, oppositeKind } from './lib/balance.ts';
import type {
  AccountDetail,
  AccountInput,
  AccountSummary,
  Transaction,
  TransactionBody,
  TransactionKind,
  TransferBody,
} from './lib/contract.ts';

/** In Node.js and browsers alike, whose types this library does without. */
declare function structuredClone<T>(value: T): T;

/** Latest first; those of a day from the last one added. */
const sort = (transactions: Transaction[]) =>
  transactions.toSorted((a, b) => (a.date === b.date ? 0 : a.date < b.date ? 1 : -1));

export type InMemoryAccountantOptions = {
  /** Accounts to start with, each belonging to its holder. */
  accounts?: AccountDetail[];
  /** The users known to the application; others are named after their id. */
  people?: readonly Person[];
};

/** The accounts kept in memory: behind the API's tests and the mocks of the web application. */
export function createInMemoryAccountant({
  accounts: initialAccounts = [],
  people = [],
}: InMemoryAccountantOptions = {}) {
  let accounts = structuredClone(initialAccounts);
  let sequence = 0;
  const nextId = (prefix: string) => `${prefix}-${++sequence}`;
  /** The other side of each transaction of a transfer, by id. */
  const counterparts = new Map<string, string>();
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
    };
  };
  const present = (account: AccountDetail): AccountDetail =>
    structuredClone({ ...account, transactions: account.transactions.map(presentTransaction) });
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
        ...body,
      };
      account.transactions = sort([transaction, ...account.transactions]);
      return structuredClone(transaction);
    },

    async transfer(user: { id: string }, body: TransferBody): Promise<boolean> {
      const source = find(user, body.sourceAccountId);
      const destination = find(user, body.destinationAccountId);
      if (source === undefined || destination === undefined) {
        return false;
      }
      const { amount, date } = body;
      const add = (account: AccountDetail, kind: TransactionKind, label: string) => {
        const id = nextId('transaction');
        account.transactions = sort([
          { id, kind, label, amount, currency: 'EUR', date, transferAccount: null },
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
      Object.assign(transaction, body);
      account.transactions = sort(account.transactions);
      const other = locate(counterparts.get(transactionId));
      if (other !== undefined) {
        const { kind, amount, date } = body;
        Object.assign(other.transaction, { kind: oppositeKind(kind), amount, date });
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
  };
}
