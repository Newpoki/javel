import type {
  AccountDetail,
  AccountInput,
  AccountSummary,
  Transaction,
  TransactionBody,
  TransferBody,
} from '@javel/accountant-utils';

/** The signed-in user, as far as the accounts need to know. */
export type AccountantUser = { id: string };

/**
 * Storage of the accounts. Every method only reaches those `user` created, and answers `null` or
 * `false` for any other, as if it did not exist.
 */
export type AccountantRepository = {
  /** The accounts, oldest first, with what they hold at the end of `today`. */
  listAccounts(user: AccountantUser, today: string): Promise<AccountSummary[]>;
  createAccount(user: AccountantUser, input: AccountInput): Promise<AccountDetail>;
  getAccount(user: AccountantUser, accountId: string): Promise<AccountDetail | null>;
  updateAccount(
    user: AccountantUser,
    accountId: string,
    input: AccountInput,
  ): Promise<AccountDetail | null>;
  /** Deletes the account and its transactions. */
  deleteAccount(user: AccountantUser, accountId: string): Promise<boolean>;
  addTransaction(
    user: AccountantUser,
    accountId: string,
    body: TransactionBody,
  ): Promise<Transaction | null>;
  /** Adds the expense and the income of a transfer, or neither when an account is missing. */
  transfer(user: AccountantUser, body: TransferBody): Promise<boolean>;
  /** Changes a transaction and, for a transfer, the amount and the date of its other side. */
  updateTransaction(
    user: AccountantUser,
    accountId: string,
    transactionId: string,
    body: TransactionBody,
  ): Promise<Transaction | null>;
  /** Deletes a transaction and, for a transfer, its other side. */
  deleteTransaction(
    user: AccountantUser,
    accountId: string,
    transactionId: string,
  ): Promise<boolean>;
};
