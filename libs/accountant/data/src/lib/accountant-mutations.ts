import type { AccountInput, ExportBody, TagBody, TransactionBody } from '@javel/accountant-utils';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import {
  addTransaction,
  createAccount,
  createTag,
  deleteAccount,
  deleteTag,
  deleteTransaction,
  exportAccount,
  transfer,
  updateAccount,
  updateTag,
  updateTransaction,
} from './accountant-api.ts';
import { accountantKeys } from './accountant-queries.ts';

/** Creates an account, held by the user. */
export function useCreateAccount() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createAccount,
    onSuccess: async (account) => {
      queryClient.setQueryData(accountantKeys.account(account.id), account);
      await queryClient.invalidateQueries({ queryKey: accountantKeys.accounts() });
    },
  });
}

/** Changes the name and the initial balance of an account. */
export function useUpdateAccount(accountId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (body: AccountInput) => updateAccount(accountId, body),
    onSuccess: async (account) => {
      queryClient.setQueryData(accountantKeys.account(accountId), account);
      await queryClient.invalidateQueries({ queryKey: accountantKeys.accounts() });
    },
  });
}

/** Deletes an account with its transactions. */
export function useDeleteAccount() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: deleteAccount,
    onSuccess: async (_data, accountId) => {
      queryClient.removeQueries({ queryKey: accountantKeys.account(accountId), exact: true });
      await queryClient.invalidateQueries({ queryKey: accountantKeys.accounts() });
    },
  });
}

/**
 * Loads everything again: a transfer is in two accounts, transactions bring tags, and tags show on
 * transactions.
 */
function useRefresh() {
  const queryClient = useQueryClient();

  return () => queryClient.invalidateQueries({ queryKey: accountantKeys.all });
}

/** Adds an expense or an income to an account. */
export function useAddTransaction(accountId: string) {
  return useMutation({
    mutationFn: (body: TransactionBody) => addTransaction(accountId, body),
    onSuccess: useRefresh(),
  });
}

/** Moves money from an account of the user to another. */
export function useTransfer() {
  return useMutation({ mutationFn: transfer, onSuccess: useRefresh() });
}

export function useUpdateTransaction(accountId: string) {
  return useMutation({
    mutationFn: ({ transactionId, body }: { transactionId: string; body: TransactionBody }) =>
      updateTransaction(accountId, transactionId, body),
    onSuccess: useRefresh(),
  });
}

export function useDeleteTransaction(accountId: string) {
  return useMutation({
    mutationFn: (transactionId: string) => deleteTransaction(accountId, transactionId),
    onSuccess: useRefresh(),
  });
}

export function useCreateTag() {
  return useMutation({ mutationFn: createTag, onSuccess: useRefresh() });
}

export function useUpdateTag(tagId: string) {
  return useMutation({
    mutationFn: (body: TagBody) => updateTag(tagId, body),
    onSuccess: useRefresh(),
  });
}

/** Deletes a tag, and takes it off every transaction. */
export function useDeleteTag() {
  return useMutation({ mutationFn: deleteTag, onSuccess: useRefresh() });
}

/** Exports months of an account to its Google Sheets document, which it may create. */
export function useExportAccount(accountId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (body: ExportBody) => exportAccount(accountId, body),
    // Whatever happened, the account may have a document now.
    onSettled: () => queryClient.invalidateQueries({ queryKey: accountantKeys.account(accountId) }),
  });
}
