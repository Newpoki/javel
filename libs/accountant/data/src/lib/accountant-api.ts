import {
  accountDetailSchema,
  accountListSchema,
  transactionSchema,
  type AccountBody,
  type AccountDetail,
  type AccountInput,
  type AccountSummary,
  type Transaction,
  type TransactionBody,
  type TransferBody,
} from '@javel/accountant-utils';
import { httpClient } from '@javel/shared-data';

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

export async function createAccount(body: AccountBody): Promise<AccountDetail> {
  const response = await httpClient.post<unknown>(ACCOUNTS, body);
  return accountDetailSchema.parse(response.data);
}

export async function updateAccount(accountId: string, body: AccountInput): Promise<AccountDetail> {
  const response = await httpClient.patch<unknown>(accountUrl(accountId), body);
  return accountDetailSchema.parse(response.data);
}

export async function deleteAccount(accountId: string): Promise<void> {
  await httpClient.delete(accountUrl(accountId));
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
