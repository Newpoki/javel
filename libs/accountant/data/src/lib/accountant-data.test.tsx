import { createQueryClient, QueryClientProvider } from '@javel/shared-data';
import { act, renderHook, waitFor } from '@testing-library/react';
import { setupServer } from 'msw/node';
import { Suspense, type ReactNode } from 'react';

import { createAccountantMocks, mockAccount, mockOpening } from '../mocks/handlers.ts';
import { exportAccount } from './accountant-api.ts';
import {
  useAddTransaction,
  useCreateRecurrence,
  useDeleteTransaction,
  useReorderAccounts,
  useStopRecurrence,
  useUpdateRecurrence,
} from './accountant-mutations.ts';
import {
  accountQueryOptions,
  isAccountNotFound,
  useAccount,
  useAccounts,
  useRecurrences,
} from './accountant-queries.ts';

const TODAY = '2026-12-20';
const { handlers } = createAccountantMocks({
  accounts: [
    mockAccount({ id: 'current', transactions: [mockOpening(10_000)] }),
    mockAccount({ id: 'savings', name: 'Livret A' }),
  ],
  now: () => new Date(`${TODAY}T12:00:00Z`),
});
const server = setupServer(...handlers);

beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
});
afterAll(() => {
  server.close();
});

describe('the data of Accountant', () => {
  it('follows the transactions added and deleted, in the account and in the list', async () => {
    const queryClient = createQueryClient();
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>
        <Suspense>{children}</Suspense>
      </QueryClientProvider>
    );
    const { result } = renderHook(
      () => ({
        account: useAccount('current'),
        accounts: useAccounts(TODAY),
        add: useAddTransaction('current'),
        remove: useDeleteTransaction('current'),
      }),
      { wrapper },
    );
    await waitFor(() => {
      expect(result.current.accounts[0]?.balance).toBe(10_000);
    });

    const added = await act(() =>
      result.current.add.mutateAsync({
        kind: 'EXPENSE',
        label: 'Stamps',
        amount: 7556,
        date: TODAY,
        tags: [],
      }),
    );
    await waitFor(() => {
      expect(result.current.accounts[0]?.balance).toBe(2444);
    });
    expect(result.current.account.transactions).toEqual([added, mockOpening(10_000)]);

    await act(() => result.current.remove.mutateAsync(added.id));
    await waitFor(() => {
      expect(result.current.account.transactions).toEqual([mockOpening(10_000)]);
    });
  });

  it('orders the accounts at once, for good', async () => {
    const queryClient = createQueryClient();
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>
        <Suspense>{children}</Suspense>
      </QueryClientProvider>
    );
    const { result } = renderHook(
      () => ({ accounts: useAccounts(TODAY), reorder: useReorderAccounts() }),
      { wrapper },
    );
    const ids = () => result.current.accounts.map(({ id }) => id);
    await waitFor(() => {
      expect(ids()).toEqual(['current', 'savings']);
    });

    await act(() => result.current.reorder.mutateAsync(['savings', 'current']));
    expect(ids()).toEqual(['savings', 'current']);
    await act(() => queryClient.refetchQueries());
    expect(ids()).toEqual(['savings', 'current']);
    // The other tests expect the first order.
    await act(() => result.current.reorder.mutateAsync(['current', 'savings']));
  });

  it('follows recurrences, created, changed and stopped', async () => {
    const queryClient = createQueryClient();
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>
        <Suspense>{children}</Suspense>
      </QueryClientProvider>
    );
    const { result } = renderHook(
      () => ({
        account: useAccount('savings'),
        recurrences: useRecurrences('savings'),
        create: useCreateRecurrence(),
        update: useUpdateRecurrence(),
        stop: useStopRecurrence(),
      }),
      { wrapper },
    );
    await waitFor(() => {
      expect(result.current.recurrences).toEqual([]);
    });

    const recurrence = await act(() =>
      result.current.create.mutateAsync({
        accountId: 'savings',
        body: {
          kind: 'INCOME',
          label: 'Interest',
          amount: 300,
          firstDate: '2026-11-25',
          lastMonth: null,
          tags: [],
        },
      }),
    );
    await waitFor(() => {
      expect(result.current.recurrences).toEqual([recurrence]);
    });
    expect(result.current.account.transactions.map(({ date }) => date)).toEqual([
      '2026-12-25',
      '2026-11-25',
    ]);

    await act(() =>
      result.current.update.mutateAsync({
        recurrenceId: recurrence.id,
        body: { label: 'Interest', amount: 400, day: 25, lastMonth: null, tags: [], today: TODAY },
      }),
    );
    await waitFor(() => {
      expect(result.current.account.transactions.map(({ amount }) => amount)).toEqual([400, 300]);
    });

    await act(() => result.current.stop.mutateAsync({ recurrenceId: recurrence.id, today: TODAY }));
    await waitFor(() => {
      expect(result.current.recurrences).toEqual([]);
    });
    expect(result.current.account.transactions).toMatchObject([
      { date: '2026-11-25', recurrenceId: null },
    ]);
  });

  it('tells an account that cannot be reached', async () => {
    const error: unknown = await createQueryClient()
      .fetchQuery(accountQueryOptions('missing'))
      .catch((reason: unknown) => reason);

    expect(isAccountNotFound(error)).toBe(true);
  });

  it('exports months, and tells why it would not', async () => {
    const november = {
      month: '2026-11',
      title: 'Novembre 2026',
      openingBalance: 10_000,
      incomes: [],
      expenses: [{ day: 3, label: 'Stamps', amount: 7556 }],
      transfers: [],
    };
    const body = {
      months: [november],
      locale: 'fr' as const,
      kind: 'ALL' as const,
      labels: {
        incomeTitle: 'Entrées d’argent',
        openingBalance: 'Solde M-1',
        incomeTotal: 'Sous total entrées',
        expenseTitle: 'Dépenses',
        expenseTotal: 'Sous total CB',
        transferTitle: 'Virements sortants',
        transferTotal: 'Sous total virements',
        grandTotal: 'Total général',
      },
      overwrite: [],
    };

    expect(await exportAccount('current', body)).toEqual({ code: 'DOCUMENT_MISSING' });
    expect(await exportAccount('current', { ...body, newDocumentName: 'Archive' })).toMatchObject({
      added: ['2026-11'],
      replaced: [],
    });
    expect(await exportAccount('current', body)).toEqual({
      code: 'MONTHS_ALREADY_EXPORTED',
      months: [{ month: '2026-11', count: 1 }],
    });
    expect(await exportAccount('current', { ...body, overwrite: ['2026-11'] })).toMatchObject({
      replaced: ['2026-11'],
    });
    await expect(exportAccount('missing', body)).rejects.toThrow();
  });
});
