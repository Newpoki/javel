import { createQueryClient, QueryClientProvider, type QueryClient } from '@javel/shared-data';
import { useInfiniteQuery } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import type { ReactNode } from 'react';

import { createGroceryMocks, mockGroceryList } from '../mocks/handlers.ts';
import { useSaveGroceryProducts, useSetProductChecked } from './grocery-mutations.ts';
import {
  groceryListQueryOptions,
  groceryListsInfiniteQueryOptions,
  isGroceryListNotFound,
} from './grocery-queries.ts';

const server = setupServer();

beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
});
afterEach(() => {
  server.resetHandlers();
});
afterAll(() => {
  server.close();
});

function setup(options: Parameters<typeof createGroceryMocks>[0] = {}) {
  const mocks = createGroceryMocks(options);
  server.use(...mocks.handlers);
  const queryClient = createQueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return { mocks, queryClient, wrapper };
}

const weekend = mockGroceryList({
  products: [
    { id: 'milk', label: 'Milk', inList: true, checked: false },
    { id: 'eggs', label: 'Eggs', inList: false, checked: false },
  ],
});

function detail(queryClient: QueryClient) {
  return queryClient.getQueryData(groceryListQueryOptions(weekend.id).queryKey);
}

describe('grocery lists data', () => {
  it('loads the lists page after page', async () => {
    const lists = ['A', 'B', 'C'].map((name) => mockGroceryList({ id: name, name }));
    const { wrapper } = setup({ lists, pageSize: 2 });

    const { result } = renderHook(() => useInfiniteQuery(groceryListsInfiniteQueryOptions), {
      wrapper,
    });
    await waitFor(() => {
      expect(result.current.hasNextPage).toBe(true);
    });
    await act(() => result.current.fetchNextPage());

    await waitFor(() => {
      expect(result.current.hasNextPage).toBe(false);
    });
    expect(
      result.current.data?.pages.flatMap((page) => page.items.map((list) => list.name)),
    ).toEqual(['A', 'B', 'C']);
  });

  it('reports a missing list as not found, without retrying', async () => {
    const { queryClient } = setup();

    const error: unknown = await queryClient
      .fetchQuery(groceryListQueryOptions('missing'))
      .catch((caught: unknown) => caught);

    expect(isGroceryListNotFound(error)).toBe(true);
  });

  it('saves the products of a list and caches the result', async () => {
    const { queryClient, wrapper, mocks } = setup({ lists: [weekend] });

    const { result } = renderHook(() => useSaveGroceryProducts(weekend.id), { wrapper });
    await act(() => result.current.mutateAsync(['Milk', 'Bread']));

    expect(detail(queryClient)?.products.map(({ label, inList }) => ({ label, inList }))).toEqual([
      { label: 'Milk', inList: true },
      { label: 'Eggs', inList: false },
      { label: 'Bread', inList: true },
    ]);
    expect(mocks.lists[0]?.products).toHaveLength(3);
  });

  it('checks a product before the API answers', async () => {
    const { queryClient, wrapper } = setup({ lists: [weekend] });
    await queryClient.fetchQuery(groceryListQueryOptions(weekend.id));
    let answer: (() => void) | undefined;
    server.use(
      http.patch('/api/grocery-lists/:id/products/:productId', async () => {
        await new Promise<void>((resolve) => {
          answer = resolve;
        });
        return HttpResponse.json({ id: 'milk', label: 'Milk', inList: true, checked: true });
      }),
    );

    const { result } = renderHook(() => useSetProductChecked(weekend.id), { wrapper });
    act(() => {
      result.current.mutate({ productId: 'milk', checked: true });
    });

    await waitFor(() => {
      expect(detail(queryClient)?.products[0]?.checked).toBe(true);
    });
    answer?.();
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
  });

  it('restores the product when checking it fails', async () => {
    const { queryClient, wrapper } = setup({ lists: [weekend] });
    await queryClient.fetchQuery(groceryListQueryOptions(weekend.id));
    server.use(
      http.patch('/api/grocery-lists/:id/products/:productId', () =>
        HttpResponse.json({ code: 'PRODUCT_NOT_FOUND' }, { status: 404 }),
      ),
    );

    const { result } = renderHook(() => useSetProductChecked(weekend.id), { wrapper });
    await act(() =>
      result.current.mutateAsync({ productId: 'milk', checked: true }).catch(() => undefined),
    );

    expect(detail(queryClient)?.products[0]?.checked).toBe(false);
  });
});
