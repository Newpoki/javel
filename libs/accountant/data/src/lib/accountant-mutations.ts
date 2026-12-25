import type {
  AccountSummary,
  AccountUpdate,
  CardBody,
  ExportBody,
  RecurrenceBody,
  RecurrenceUpdate,
  TagBody,
  TransactionBody,
} from '@javel/accountant-utils';
import { mutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';

import {
  addTransaction,
  createAccount,
  createCard,
  createRecurrence,
  createTag,
  deleteAccount,
  deleteCard,
  deleteTag,
  deleteTransaction,
  exportAccount,
  leaveAccount,
  removeAccountShare,
  reorderAccounts,
  shareAccount,
  stopRecurrence,
  transfer,
  updateAccount,
  updateCard,
  updateRecurrence,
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

/** Orders the accounts of the user, given all their ids; those left out go last. */
export function useReorderAccounts() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: reorderAccounts,
    onSuccess: async (_data, accountIds) => {
      // At once, for the list not to jump back until it is loaded again.
      const placeOf = ({ id }: AccountSummary) =>
        accountIds.includes(id) ? accountIds.indexOf(id) : accountIds.length;
      const queryKey = accountantKeys.accounts();
      await queryClient.cancelQueries({ queryKey });
      queryClient.setQueriesData<AccountSummary[]>({ queryKey }, (accounts) =>
        accounts?.toSorted((a, b) => placeOf(a) - placeOf(b)),
      );
      await queryClient.invalidateQueries({ queryKey });
    },
  });
}

/** Renames an account: its balance never changes. */
export function useUpdateAccount(accountId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (body: AccountUpdate) => updateAccount(accountId, body),
    onSuccess: async (account) => {
      queryClient.setQueryData(accountantKeys.account(accountId), account);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: accountantKeys.accounts() }),
        queryClient.invalidateQueries({ queryKey: accountantKeys.activity(accountId) }),
      ]);
    },
  });
}

/** Deletes an account with its transactions. */
export function useDeleteAccount() {
  return useMutation(useRemoval(deleteAccount));
}

/** Leaves an account shared with the user. */
export function useLeaveAccount() {
  return useMutation(useRemoval(leaveAccount));
}

/** Options of a mutation taking an account, given its id, away from the user. */
function useRemoval(remove: (accountId: string) => Promise<void>) {
  const queryClient = useQueryClient();

  return mutationOptions({
    mutationFn: remove,
    onSuccess: async (_data, accountId) => {
      queryClient.removeQueries({ queryKey: accountantKeys.account(accountId), exact: true });
      queryClient.removeQueries({ queryKey: accountantKeys.activity(accountId) });
      await queryClient.invalidateQueries({ queryKey: accountantKeys.accounts() });
    },
  });
}

/** Shares an account with more people, known by their emails. */
export function useShareAccount(accountId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (emails: string[]) => shareAccount(accountId, { emails }),
    onSuccess: async (account) => {
      queryClient.setQueryData(accountantKeys.account(accountId), account);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: accountantKeys.accounts() }),
        queryClient.invalidateQueries({ queryKey: accountantKeys.activity(accountId) }),
      ]);
    },
  });
}

/** Stops sharing an account with a person, given the id of their share. */
export function useRemoveAccountShare(accountId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (shareId: string) => removeAccountShare(accountId, shareId),
    onSuccess: async (account) => {
      queryClient.setQueryData(accountantKeys.account(accountId), account);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: accountantKeys.accounts() }),
        queryClient.invalidateQueries({ queryKey: accountantKeys.activity(accountId) }),
      ]);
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

/**
 * Creates a recurrence of an account, the source of a transfer, which adds its transactions up to
 * the current month.
 */
export function useCreateRecurrence() {
  return useMutation({
    mutationFn: ({ accountId, body }: { accountId: string; body: RecurrenceBody }) =>
      createRecurrence(accountId, body),
    onSuccess: useRefresh(),
  });
}

/** Changes a recurrence, its transactions to come included. */
export function useUpdateRecurrence() {
  return useMutation({
    mutationFn: ({ recurrenceId, body }: { recurrenceId: string; body: RecurrenceUpdate }) =>
      updateRecurrence(recurrenceId, body),
    onSuccess: useRefresh(),
  });
}

/** Stops a recurrence, deleting its transactions to come. */
export function useStopRecurrence() {
  return useMutation({
    mutationFn: ({ recurrenceId, today }: { recurrenceId: string; today: string }) =>
      stopRecurrence(recurrenceId, today),
    onSuccess: useRefresh(),
  });
}

/** Creates a tag of an account. */
export function useCreateTag(accountId: string) {
  return useMutation({
    mutationFn: (body: TagBody) => createTag(accountId, body),
    onSuccess: useRefresh(),
  });
}

export function useUpdateTag(accountId: string, tagId: string) {
  return useMutation({
    mutationFn: (body: TagBody) => updateTag(accountId, tagId, body),
    onSuccess: useRefresh(),
  });
}

/** Deletes a tag of an account, and takes it off its transactions. */
export function useDeleteTag(accountId: string) {
  return useMutation({
    mutationFn: (tagId: string) => deleteTag(accountId, tagId),
    onSuccess: useRefresh(),
  });
}

/** Adds a card to an account, whose list tells whether it has any. */
export function useCreateCard(accountId: string) {
  return useMutation({
    mutationFn: (body: CardBody) => createCard(accountId, body),
    onSuccess: useRefresh(),
  });
}

/** Changes what a card looks like. */
export function useUpdateCard(accountId: string, cardId: string) {
  return useMutation({
    mutationFn: (body: CardBody) => updateCard(accountId, cardId, body),
    onSuccess: useRefresh(),
  });
}

/** Deletes a card, whose payments are no longer added. */
export function useDeleteCard(accountId: string) {
  return useMutation({
    mutationFn: (cardId: string) => deleteCard(accountId, cardId),
    onSuccess: useRefresh(),
  });
}

/** Exports months of an account to its Google Sheets document, which it may create. */
export function useExportAccount(accountId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (body: ExportBody) => exportAccount(accountId, body),
    // Whatever happened, the account may have a document now, and its history the export.
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: accountantKeys.account(accountId) }),
        queryClient.invalidateQueries({ queryKey: accountantKeys.activity(accountId) }),
      ]),
  });
}
