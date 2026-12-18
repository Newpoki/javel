import { createQueryClient, QueryClientProvider, type QueryClient } from '@javel/shared-data';
import { act, renderHook, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import type { ReactNode } from 'react';

import { createGroceryMocks, mockGroceryList, mockGroceryProduct } from '../mocks/handlers.ts';
import {
  isProductLabelTaken,
  useDeleteGroceryList,
  useDeleteGroceryProduct,
  useLeaveGroceryList,
  useRemoveGroceryListShare,
  useRenameGroceryList,
  useSaveGroceryProducts,
  useSetAllProductsChecked,
  useSetProductChecked,
  useShareGroceryList,
  useUpdateGroceryProduct,
} from './grocery-mutations.ts';
import {
  groceryListQueryOptions,
  isGroceryListNotFound,
  groceryListsInfiniteQueryOptions,
  useGroceryLists,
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
    mockGroceryProduct(),
    mockGroceryProduct({ id: 'eggs', label: 'Eggs', inList: false }),
  ],
});

function detail(queryClient: QueryClient) {
  return queryClient.getQueryData(groceryListQueryOptions(weekend.id).queryKey);
}

describe('grocery lists data', () => {
  it('loads the lists page after page', async () => {
    const lists = ['A', 'B', 'C'].map((name) => mockGroceryList({ id: name, name }));
    const { wrapper } = setup({ lists, pageSize: 2 });

    const { result } = renderHook(() => useGroceryLists(), {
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
      result.current.data.pages.flatMap((page) => page.items.map((list) => list.name)),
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
    await act(() => result.current.mutateAsync({ labels: ['Milk', 'Bread'] }));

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
        return HttpResponse.json(mockGroceryProduct({ checked: true }));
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

  it('deletes a product for good before the API answers', async () => {
    const { mocks, queryClient, wrapper } = setup({ lists: [weekend] });
    await queryClient.fetchQuery(groceryListQueryOptions(weekend.id));

    const { result } = renderHook(() => useDeleteGroceryProduct(weekend.id), { wrapper });
    act(() => {
      result.current.mutate('milk');
    });

    await waitFor(() => {
      expect(detail(queryClient)?.products.map((product) => product.id)).toEqual(['eggs']);
    });
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(mocks.lists[0]?.products.map((product) => product.id)).toEqual(['eggs']);
  });

  it('restores the product when deleting it fails', async () => {
    const { queryClient, wrapper } = setup({ lists: [weekend] });
    await queryClient.fetchQuery(groceryListQueryOptions(weekend.id));
    server.use(
      http.delete('/api/grocery-lists/:id/products/:productId', () =>
        HttpResponse.json({ code: 'PRODUCT_NOT_FOUND' }, { status: 404 }),
      ),
    );

    const { result } = renderHook(() => useDeleteGroceryProduct(weekend.id), { wrapper });
    await act(() => result.current.mutateAsync('milk').catch(() => undefined));

    expect(detail(queryClient)?.products.map((product) => product.id)).toEqual(['milk', 'eggs']);
  });

  it('updates a product and caches the result, recognising a name already taken', async () => {
    const { queryClient, wrapper, mocks } = setup({ lists: [weekend] });
    await queryClient.fetchQuery(groceryListQueryOptions(weekend.id));
    const changes = { label: 'Oat milk', quantity: 2, unit: 'l', notes: null, price: 1.5 };

    const { result } = renderHook(() => useUpdateGroceryProduct(weekend.id), { wrapper });
    await act(() => result.current.mutateAsync({ productId: 'milk', changes }));

    expect(detail(queryClient)?.products[0]).toEqual(mockGroceryProduct(changes));
    expect(mocks.lists[0]?.products[0]).toEqual(mockGroceryProduct(changes));

    const error: unknown = await act(() =>
      result.current
        .mutateAsync({ productId: 'milk', changes: { ...changes, label: 'eggs' } })
        .catch((caught: unknown) => caught),
    );
    expect(isProductLabelTaken(error)).toBe(true);
  });

  it('renames a list and caches the result', async () => {
    const { queryClient, wrapper, mocks } = setup({ lists: [weekend] });

    const { result } = renderHook(() => useRenameGroceryList(weekend.id), { wrapper });
    await act(() => result.current.mutateAsync('Party'));

    expect(detail(queryClient)?.name).toBe('Party');
    expect(mocks.lists[0]?.name).toBe('Party');
  });

  it('deletes a list and removes it from the lists', async () => {
    const other = mockGroceryList({ id: 'list-2', name: 'Party' });
    const { queryClient, wrapper, mocks } = setup({ lists: [weekend, other] });
    await queryClient.fetchInfiniteQuery(groceryListsInfiniteQueryOptions);
    await queryClient.fetchQuery(groceryListQueryOptions(weekend.id));

    const { result } = renderHook(() => useDeleteGroceryList(), { wrapper });
    await act(() => result.current.mutateAsync(weekend.id));

    expect(detail(queryClient)).toBeUndefined();
    expect(
      queryClient
        .getQueryData(groceryListsInfiniteQueryOptions.queryKey)
        ?.pages.flatMap((page) => page.items.map((list) => list.id)),
    ).toEqual(['list-2']);
    expect(mocks.lists.map((list) => list.id)).toEqual(['list-2']);
  });

  it('checks every product of the list before the API answers', async () => {
    const { queryClient, wrapper } = setup({ lists: [weekend] });
    await queryClient.fetchQuery(groceryListQueryOptions(weekend.id));

    let answer: (() => void) | undefined;
    server.use(
      http.patch('/api/grocery-lists/:id/products', async () => {
        await new Promise<void>((resolve) => {
          answer = resolve;
        });
        return HttpResponse.json({
          ...weekend,
          products: [{ ...weekend.products[0], checked: true }, weekend.products[1]],
        });
      }),
    );

    const { result } = renderHook(() => useSetAllProductsChecked(weekend.id), { wrapper });
    act(() => {
      result.current.mutate(true);
    });

    await waitFor(() => {
      expect(detail(queryClient)?.products.map(({ checked }) => checked)).toEqual([true, false]);
    });
    answer?.();
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(detail(queryClient)?.products.map(({ checked }) => checked)).toEqual([true, false]);
  });

  it('refreshes the checked counts of the lists once a product is checked', async () => {
    const { queryClient, wrapper } = setup({ lists: [weekend] });
    await queryClient.fetchInfiniteQuery(groceryListsInfiniteQueryOptions);

    const { result } = renderHook(() => useSetProductChecked(weekend.id), { wrapper });
    await act(() => result.current.mutateAsync({ productId: 'milk', checked: true }));

    expect(
      queryClient.getQueryState(groceryListsInfiniteQueryOptions.queryKey)?.isInvalidated,
    ).toBe(true);
  });

  it('shares a list, stops sharing it, and leaves one', async () => {
    const party = mockGroceryList({ id: 'party', role: 'guest', shared: true });
    const { mocks, queryClient, wrapper } = setup({ lists: [weekend, party] });
    const { result } = renderHook(
      () => ({
        share: useShareGroceryList(weekend.id),
        remove: useRemoveGroceryListShare(weekend.id),
        leave: useLeaveGroceryList(),
      }),
      { wrapper },
    );

    await act(() => result.current.share.mutateAsync(['grace@example.com']));
    expect(detail(queryClient)).toMatchObject({
      shared: true,
      members: [{ email: 'grace@example.com', person: null }],
    });

    const [member] = mocks.lists[0]?.members ?? [];
    await act(() => result.current.remove.mutateAsync(member?.id ?? ''));
    expect(detail(queryClient)).toMatchObject({ shared: false, members: [] });

    await act(() => result.current.leave.mutateAsync(party.id));
    expect(mocks.lists.map(({ id }) => id)).toEqual([weekend.id]);
  });
});
