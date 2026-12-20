import type {
  AccountDetail,
  AccountInput,
  AccountSummary,
  TagBody,
  TagSummary,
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
  /** The Google Sheets document of an account; its id is null before the first export. */
  getExportDocument(
    user: AccountantUser,
    accountId: string,
  ): Promise<{ spreadsheetId: string | null } | null>;
  setExportDocument(user: AccountantUser, accountId: string, spreadsheetId: string): Promise<void>;
  addTransaction(
    user: AccountantUser,
    accountId: string,
    body: TransactionBody,
  ): Promise<Transaction | null>;
  /** Adds the expense and the income of a transfer, or neither when an account is missing. */
  transfer(user: AccountantUser, body: TransferBody): Promise<boolean>;
  /** Changes a transaction and, for a transfer, the amount, the date and the tags of its other side. */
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
  /** The tags of the user, by name. */
  listTags(user: AccountantUser): Promise<TagSummary[]>;
  /** Creates a tag; `TAKEN` when the user has one of that name, whatever its case. */
  createTag(user: AccountantUser, body: TagBody): Promise<TagSummary | 'TAKEN'>;
  updateTag(
    user: AccountantUser,
    tagId: string,
    body: TagBody,
  ): Promise<TagSummary | 'TAKEN' | null>;
  /** Deletes a tag, and takes it off every transaction. */
  deleteTag(user: AccountantUser, tagId: string): Promise<boolean>;
};
