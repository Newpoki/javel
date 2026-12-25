import {
  accountDetailSchema,
  accountListSchema,
  activityPageSchema,
  cardListSchema,
  cardSchema,
  createdCardSchema,
  exportFailureSchema,
  exportRefusalSchema,
  exportResultSchema,
  recurrenceListSchema,
  recurrenceSchema,
  tagListSchema,
  tagSummarySchema,
  transactionSchema,
  type AccountBody,
  type AccountDetail,
  type AccountOrderBody,
  type AccountUpdate,
  type AccountSummary,
  type ActivityPage,
  type Card,
  type CardBody,
  type CreatedCard,
  type ExportBody,
  type ExportFailure,
  type ExportRefusal,
  type ExportResult,
  type Recurrence,
  type RecurrenceBody,
  type RecurrenceUpdate,
  type TagBody,
  type TagSummary,
  type Transaction,
  type TransactionBody,
  type TransferBody,
} from '@javel/accountant-utils';
import { httpClient, httpErrorBody } from '@javel/shared-data';
import type { ShareBody } from '@javel/shared-utils/sharing';

/** Calls of the Accountant API; responses are checked against the shared contract. */

const ACCOUNTS = '/accountant/accounts';
const accountUrl = (accountId: string) => `${ACCOUNTS}/${encodeURIComponent(accountId)}`;
const transactionUrl = (accountId: string, transactionId: string) =>
  `${accountUrl(accountId)}/transactions/${encodeURIComponent(transactionId)}`;

export async function fetchAccounts(today: string): Promise<AccountSummary[]> {
  const response = await httpClient.get<unknown>(ACCOUNTS, { params: { today } });
  return accountListSchema.parse(response.data);
}

export async function fetchAccount(accountId: string): Promise<AccountDetail> {
  const response = await httpClient.get<unknown>(accountUrl(accountId));
  return accountDetailSchema.parse(response.data);
}

/** Orders the accounts for the user only. */
export async function reorderAccounts(accountIds: readonly string[]): Promise<void> {
  await httpClient.put('/accountant/account-order', {
    accountIds: [...accountIds],
  } satisfies AccountOrderBody);
}

export async function createAccount(body: AccountBody): Promise<AccountDetail> {
  const response = await httpClient.post<unknown>(ACCOUNTS, body);
  return accountDetailSchema.parse(response.data);
}

export async function updateAccount(
  accountId: string,
  body: AccountUpdate,
): Promise<AccountDetail> {
  const response = await httpClient.patch<unknown>(accountUrl(accountId), body);
  return accountDetailSchema.parse(response.data);
}

export async function deleteAccount(accountId: string): Promise<void> {
  await httpClient.delete(accountUrl(accountId));
}

export async function shareAccount(accountId: string, body: ShareBody): Promise<AccountDetail> {
  const response = await httpClient.post<unknown>(`${accountUrl(accountId)}/shares`, body);
  return accountDetailSchema.parse(response.data);
}

export async function removeAccountShare(
  accountId: string,
  shareId: string,
): Promise<AccountDetail> {
  const response = await httpClient.delete<unknown>(
    `${accountUrl(accountId)}/shares/${encodeURIComponent(shareId)}`,
  );
  return accountDetailSchema.parse(response.data);
}

/** Takes the user out of an account shared with them. */
export async function leaveAccount(accountId: string): Promise<void> {
  await httpClient.delete(`${accountUrl(accountId)}/membership`);
}

export async function addTransaction(
  accountId: string,
  body: TransactionBody,
): Promise<Transaction> {
  const response = await httpClient.post<unknown>(`${accountUrl(accountId)}/transactions`, body);
  return transactionSchema.parse(response.data);
}

export async function transfer(body: TransferBody): Promise<void> {
  await httpClient.post('/accountant/transfers', body);
}

export async function updateTransaction(
  accountId: string,
  transactionId: string,
  body: TransactionBody,
): Promise<Transaction> {
  const response = await httpClient.put<unknown>(transactionUrl(accountId, transactionId), body);
  return transactionSchema.parse(response.data);
}

export async function deleteTransaction(accountId: string, transactionId: string): Promise<void> {
  await httpClient.delete(transactionUrl(accountId, transactionId));
}

export async function fetchActivity(accountId: string, cursor?: string): Promise<ActivityPage> {
  const response = await httpClient.get<unknown>(`${accountUrl(accountId)}/activity`, {
    params: cursor === undefined ? {} : { cursor },
  });
  return activityPageSchema.parse(response.data);
}

export async function fetchRecurrences(accountId: string): Promise<Recurrence[]> {
  const response = await httpClient.get<unknown>(`${accountUrl(accountId)}/recurrences`);
  return recurrenceListSchema.parse(response.data);
}

export async function createRecurrence(
  accountId: string,
  body: RecurrenceBody,
): Promise<Recurrence> {
  const response = await httpClient.post<unknown>(`${accountUrl(accountId)}/recurrences`, body);
  return recurrenceSchema.parse(response.data);
}

const recurrenceUrl = (recurrenceId: string) =>
  `/accountant/recurrences/${encodeURIComponent(recurrenceId)}`;

export async function updateRecurrence(
  recurrenceId: string,
  body: RecurrenceUpdate,
): Promise<Recurrence> {
  const response = await httpClient.put<unknown>(recurrenceUrl(recurrenceId), body);
  return recurrenceSchema.parse(response.data);
}

/** Stops a recurrence, deleting its transactions after `today`. */
export async function stopRecurrence(recurrenceId: string, today: string): Promise<void> {
  await httpClient.delete(recurrenceUrl(recurrenceId), { params: { today } });
}

const tagsUrl = (accountId: string) => `${accountUrl(accountId)}/tags`;
const tagUrl = (accountId: string, tagId: string) =>
  `${tagsUrl(accountId)}/${encodeURIComponent(tagId)}`;

export async function fetchTags(accountId: string): Promise<TagSummary[]> {
  const response = await httpClient.get<unknown>(tagsUrl(accountId));
  return tagListSchema.parse(response.data);
}

export async function createTag(accountId: string, body: TagBody): Promise<TagSummary> {
  const response = await httpClient.post<unknown>(tagsUrl(accountId), body);
  return tagSummarySchema.parse(response.data);
}

export async function updateTag(
  accountId: string,
  tagId: string,
  body: TagBody,
): Promise<TagSummary> {
  const response = await httpClient.put<unknown>(tagUrl(accountId, tagId), body);
  return tagSummarySchema.parse(response.data);
}

export async function deleteTag(accountId: string, tagId: string): Promise<void> {
  await httpClient.delete(tagUrl(accountId, tagId));
}

const cardsUrl = (accountId: string) => `${accountUrl(accountId)}/cards`;
const cardUrl = (accountId: string, cardId: string) =>
  `${cardsUrl(accountId)}/${encodeURIComponent(cardId)}`;

export async function fetchCards(accountId: string): Promise<Card[]> {
  const response = await httpClient.get<unknown>(cardsUrl(accountId));
  return cardListSchema.parse(response.data);
}

/** Adds a card to an account; its token is never told again. */
export async function createCard(accountId: string, body: CardBody): Promise<CreatedCard> {
  const response = await httpClient.post<unknown>(cardsUrl(accountId), body);
  return createdCardSchema.parse(response.data);
}

export async function updateCard(accountId: string, cardId: string, body: CardBody): Promise<Card> {
  const response = await httpClient.put<unknown>(cardUrl(accountId, cardId), body);
  return cardSchema.parse(response.data);
}

export async function deleteCard(accountId: string, cardId: string): Promise<void> {
  await httpClient.delete(cardUrl(accountId, cardId));
}

/** Why an export failed, as the API tells it; `null` for any other error. */
export function exportFailureOf(error: unknown): ExportFailure | null {
  const failure = exportFailureSchema.safeParse(httpErrorBody(error));
  return failure.success ? failure.data : null;
}

/**
 * Exports months of an account to its Google Sheets document. Gives why nothing was exported when it
 * is for the user to act; any other failure is thrown.
 */
export async function exportAccount(
  accountId: string,
  body: ExportBody,
): Promise<ExportResult | ExportRefusal> {
  try {
    const response = await httpClient.post<unknown>(`${accountUrl(accountId)}/export`, body);
    return exportResultSchema.parse(response.data);
  } catch (error) {
    const refusal = exportRefusalSchema.safeParse(httpErrorBody(error));
    if (refusal.success) {
      return refusal.data;
    }
    throw error;
  }
}
