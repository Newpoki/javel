import type { AccountInput, TransactionBody } from '@javel/accountant-utils';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import {
  addTransaction,
  createAccount,
  deleteAccount,
  deleteTransaction,
  transfer,
  updateAccount,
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

/** Loads the accounts again after a change in transactions: a transfer is in two of them. */
function useRefreshAccounts() {
  const queryClient = useQueryClient();

  return () => queryClient.invalidateQueries({ queryKey: accountantKeys.all });
}

/** Adds an expense or an income to an account. */
export function useAddTransaction(accountId: string) {
  return useMutation({
    mutationFn: (body: TransactionBody) => addTransaction(accountId, body),
    onSuccess: useRefreshAccounts(),
  });
}

/** Moves money from an account of the user to another. */
export function useTransfer() {
  return useMutation({ mutationFn: transfer, onSuccess: useRefreshAccounts() });
}

export function useUpdateTransaction(accountId: string) {
  return useMutation({
    mutationFn: ({ transactionId, body }: { transactionId: string; body: TransactionBody }) =>
      updateTransaction(accountId, transactionId, body),
    onSuccess: useRefreshAccounts(),
  });
}

export function useDeleteTransaction(accountId: string) {
  return useMutation({
    mutationFn: (transactionId: string) => deleteTransaction(accountId, transactionId),
    onSuccess: useRefreshAccounts(),
  });
}
