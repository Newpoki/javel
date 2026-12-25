import type {
  AccountDetail,
  ActivityPage,
  AccountInput,
  AccountUpdate,
  AccountSummary,
  Card,
  CardBody,
  Recurrence,
  RecurrenceBody,
  RecurrenceUpdate,
  TagBody,
  TagSummary,
  Transaction,
  TransactionBody,
  TransferBody,
} from '@javel/accountant-utils';
import type { Audience, ShareRefusal, SharingUser } from '@javel/shared-utils/sharing';

/** Where a page of the history starts: after the entry of this date and id. */
export type ActivityCursor = { date: Date; id: string };

/** What a change touches: accounts, and those of a transaction or a recurrence. */
export type AudienceTarget = {
  accountIds?: readonly string[];
  transactionId?: string;
  recurrenceId?: string;
};

/** Everyone who can access an account. */
export type AccountAudience = Audience & { accountId: string };

/** The signed-in user, as far as the accounts need to know. */
export type AccountantUser = SharingUser;

/** The card that a token stands for, with the person who added it. */
export type PayingCard = {
  id: string;
  lastDigits: string;
  account: { id: string; name: string };
  user: AccountantUser;
};

/**
 * Storage of the accounts. Every method only reaches those `user` created or that are shared with
 * their verified email, and answers `null` or `false` for any other, as if it did not exist. Those
 * marked "owner only" do the same for the accounts shared with them. Each change writes what it
 * did in the history of the accounts it touches, but for the transactions that recurrences add and
 * the cards, which are personal.
 */
export type AccountantRepository = {
  /**
   * The accounts, with what they hold at the end of `today`: those that the user placed, in their
   * order, then the others, oldest first.
   */
  listAccounts(user: AccountantUser, today: string): Promise<AccountSummary[]>;
  /** Orders the accounts for the user only, leaving out those they cannot reach. */
  reorderAccounts(user: AccountantUser, accountIds: readonly string[]): Promise<void>;
  /** Creates an account, with its opening transaction when it holds money. */
  createAccount(user: AccountantUser, input: AccountInput): Promise<AccountDetail>;
  getAccount(user: AccountantUser, accountId: string): Promise<AccountDetail | null>;
  /** Renames an account; its balance never changes. */
  updateAccount(
    user: AccountantUser,
    accountId: string,
    input: AccountUpdate,
  ): Promise<AccountDetail | null>;
  /** Owner only. Deletes the account and its transactions. */
  deleteAccount(user: AccountantUser, accountId: string): Promise<boolean>;
  /** Owner only. Shares the account with `emails`, besides those it already is shared with. */
  shareAccount(
    user: AccountantUser,
    accountId: string,
    emails: readonly string[],
  ): Promise<AccountDetail | ShareRefusal | null>;
  /** Owner only. Stops sharing the account with a person; null when the share does not exist. */
  removeAccountShare(
    user: AccountantUser,
    accountId: string,
    shareId: string,
  ): Promise<AccountDetail | null>;
  /** Takes the user out of an account shared with them; false when it is not. */
  leaveAccount(user: AccountantUser, accountId: string): Promise<boolean>;
  /**
   * The Google Sheets document that `user` exports an account to, in their own Google Drive; its id
   * is null before their first export.
   */
  getExportDocument(
    user: AccountantUser,
    accountId: string,
  ): Promise<{ spreadsheetId: string | null } | null>;
  setExportDocument(user: AccountantUser, accountId: string, spreadsheetId: string): Promise<void>;
  /** Adds a transaction, maybe paid with a card of the user, which was then last used now. */
  addTransaction(
    user: AccountantUser,
    accountId: string,
    body: TransactionBody,
    cardId?: string,
  ): Promise<Transaction | null>;
  /** Adds the expense and the income of a transfer, or neither when an account is missing. */
  transfer(user: AccountantUser, body: TransferBody): Promise<boolean>;
  /**
   * Changes a transaction and, for a transfer, the amount, the date and the tags of its other side.
   * The opening transaction is never found.
   */
  updateTransaction(
    user: AccountantUser,
    accountId: string,
    transactionId: string,
    body: TransactionBody,
  ): Promise<Transaction | null>;
  /** Deletes a transaction and, for a transfer, its other side; never the opening transaction. */
  deleteTransaction(
    user: AccountantUser,
    accountId: string,
    transactionId: string,
  ): Promise<boolean>;
  /**
   * Adds the transactions that the recurrences of the user owe up to the month `through`, included.
   * Each month is gone through once: a transaction deleted afterwards is not added again.
   */
  catchUp(user: AccountantUser, through: string): Promise<void>;
  /** The recurrences of an account, transfers coming in included, by day; null without it. */
  listRecurrences(user: AccountantUser, accountId: string): Promise<Recurrence[] | null>;
  /**
   * Creates a recurrence of an account, the source of a transfer; null when an account is missing.
   * Its transactions come with the next {@link AccountantRepository.catchUp}.
   */
  createRecurrence(
    user: AccountantUser,
    accountId: string,
    body: RecurrenceBody,
  ): Promise<Recurrence | null>;
  /**
   * Changes a recurrence and its transactions after `today`, deleting those after its new last
   * month; `INVALID` when that month comes before its first.
   */
  updateRecurrence(
    user: AccountantUser,
    recurrenceId: string,
    body: RecurrenceUpdate,
  ): Promise<Recurrence | 'INVALID' | null>;
  /** Deletes a recurrence and its transactions after `today`; the others stay, as ordinary ones. */
  stopRecurrence(user: AccountantUser, recurrenceId: string, today: string): Promise<boolean>;
  /** The tags of an account, by name. */
  listTags(user: AccountantUser, accountId: string): Promise<TagSummary[] | null>;
  /** Creates a tag of an account; `TAKEN` when it has one of that name, whatever its case. */
  createTag(
    user: AccountantUser,
    accountId: string,
    body: TagBody,
  ): Promise<TagSummary | 'TAKEN' | null>;
  updateTag(
    user: AccountantUser,
    accountId: string,
    tagId: string,
    body: TagBody,
  ): Promise<TagSummary | 'TAKEN' | null>;
  /** Deletes a tag of an account, and takes it off its transactions. */
  deleteTag(user: AccountantUser, accountId: string, tagId: string): Promise<boolean>;
  /** The cards that the user added to an account, oldest first; those of its other members are theirs. */
  listCards(user: AccountantUser, accountId: string): Promise<Card[] | null>;
  /** Adds a card of the user to an account, recognized by the hash of its token. */
  createCard(
    user: AccountantUser,
    accountId: string,
    body: CardBody,
    tokenHash: string,
  ): Promise<Card | null>;
  /** Changes what a card of the user looks like; its token stays the same. */
  updateCard(
    user: AccountantUser,
    accountId: string,
    cardId: string,
    body: CardBody,
  ): Promise<Card | null>;
  /**
   * Deletes a card of the user: it no longer shows and its token no longer works, but its expenses
   * still tell where they come from.
   */
  deleteCard(user: AccountantUser, accountId: string, cardId: string): Promise<boolean>;
  /** The card whose token has this hash, whether its user still reaches the account or not. */
  findCardByTokenHash(tokenHash: string): Promise<PayingCard | null>;
  /** Whether a card added an expense of this label and amount since a moment. */
  hasCardPayment(
    cardId: string,
    payment: { label: string; amount: number },
    since: Date,
  ): Promise<boolean>;
  /**
   * What the members did to an account, latest first; null without it. The emails of those
   * invited are only told to its holder.
   */
  listActivity(
    user: AccountantUser,
    accountId: string,
    page: { cursor?: ActivityCursor | undefined; limit: number },
  ): Promise<ActivityPage | null>;
  /** Writes in the history of an account that the user exported these months. */
  recordExport(user: AccountantUser, accountId: string, months: readonly string[]): Promise<void>;
  /**
   * Who can access the accounts that `target` touches: the other side of a transfer, the
   * destination of a recurrence included. Whatever the user, to tell them about a change.
   */
  getAudience(target: AudienceTarget): Promise<AccountAudience[]>;
};
