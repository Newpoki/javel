import { createQueryClient, QueryClientProvider } from '@javel/shared-data';
import { act, renderHook, waitFor } from '@testing-library/react';
import { setupServer } from 'msw/node';
import { Suspense, type ReactNode } from 'react';

import { createAccountantMocks, mockAccount } from '../mocks/handlers.ts';
import { useAddTransaction, useDeleteTransaction } from './accountant-mutations.ts';
import {
  accountQueryOptions,
  isAccountNotFound,
  useAccount,
  useAccounts,
} from './accountant-queries.ts';

const TODAY = '2026-12-20';
const { handlers } = createAccountantMocks({
  accounts: [mockAccount({ id: 'current', initialBalance: 10_000 })],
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
    expect(result.current.account.transactions).toEqual([added]);

    await act(() => result.current.remove.mutateAsync(added.id));
    await waitFor(() => {
      expect(result.current.account.transactions).toEqual([]);
    });
  });

  it('tells an account that cannot be reached', async () => {
    const error: unknown = await createQueryClient()
      .fetchQuery(accountQueryOptions('missing'))
      .catch((reason: unknown) => reason);

    expect(isAccountNotFound(error)).toBe(true);
  });
});
