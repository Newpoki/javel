import { createQueryClient, QueryClientProvider } from '@javel/shared-data';
import { MockEventSource } from '@javel/shared-data/mocks';
import { act, renderHook, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import type { ReactNode } from 'react';

import { createGroceryMocks, mockGroceryList, mockGroceryProduct } from '../mocks/handlers.ts';
import { useSetProductChecked } from './grocery-mutations.ts';
import { useGroceryList, useIsGroceryListGone } from './grocery-queries.ts';
import { useGroceryListEvents } from './use-grocery-list-events.ts';

const server = setupServer();
const event = { groceryListId: 'list-1' };

beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
});
beforeEach(() => {
  vi.stubGlobal('EventSource', MockEventSource);
});
afterEach(() => {
  vi.useRealTimers();
  server.resetHandlers();
});
afterAll(() => {
  vi.unstubAllGlobals();
  server.close();
});

async function setup() {
  const mocks = createGroceryMocks({
    lists: [
      mockGroceryList({
        shared: true,
        products: [mockGroceryProduct(), mockGroceryProduct({ id: 'eggs', label: 'Eggs' })],
      }),
    ],
  });
  server.use(...mocks.handlers);
  const queryClient = createQueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  const view = renderHook(
    ({ enabled }: { enabled: boolean }) => {
      useGroceryListEvents(enabled);
      return {
        list: useGroceryList('list-1'),
        gone: useIsGroceryListGone('list-1'),
        check: useSetProductChecked('list-1'),
      };
    },
    { wrapper, initialProps: { enabled: true } },
  );
  await waitFor(() => {
    expect(view.result.current.list.products).toHaveLength(2);
  });
  const checked = () => view.result.current.list.products.map((product) => product.checked);
  /** Somebody else checks a product. */
  const checkRemotely = (index: number) => {
    const product = mocks.lists[0]?.products[index];
    if (product !== undefined) {
      product.checked = true;
    }
  };
  return { ...view, mocks, checked, checkRemotely };
}

describe('useGroceryListEvents', () => {
  it('connects only while enabled', async () => {
    const { rerender, unmount } = await setup();
    expect([...MockEventSource.connections].map(({ url }) => url)).toEqual([
      '/api/grocery-lists/events',
    ]);

    rerender({ enabled: false });
    expect(MockEventSource.connections.size).toBe(0);

    rerender({ enabled: true });
    expect(MockEventSource.connections.size).toBe(1);
    unmount();
    expect(MockEventSource.connections.size).toBe(0);
  });

  it('shows what others change', async () => {
    const { checked, checkRemotely } = await setup();
    checkRemotely(0);

    act(() => {
      MockEventSource.send(event);
    });

    await waitFor(() => {
      expect(checked()).toEqual([true, false]);
    });
  });

  it('catches up once connected, and when the page is shown again', async () => {
    const { checked, checkRemotely } = await setup();

    checkRemotely(0);
    act(() => {
      MockEventSource.open();
    });
    await waitFor(() => {
      expect(checked()).toEqual([true, false]);
    });

    const [before] = MockEventSource.connections;
    checkRemotely(1);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(MockEventSource.connections.size).toBe(1);
    expect([...MockEventSource.connections][0]).not.toBe(before);
    act(() => {
      MockEventSource.open();
    });
    await waitFor(() => {
      expect(checked()).toEqual([true, true]);
    });
  });

  it('waits for the changes of the user to be saved before loading the list', async () => {
    const { result, checked, checkRemotely, mocks } = await setup();
    let loads = 0;
    const saving = new EventTarget();
    server.use(
      http.get('/api/grocery-lists/list-1', () => {
        loads += 1;
        return HttpResponse.json(mocks.lists[0]);
      }),
      http.patch('/api/grocery-lists/list-1/products/milk', async () => {
        await new Promise((resolve) => {
          saving.addEventListener('end', resolve, { once: true });
        });
        checkRemotely(0);
        return HttpResponse.json(mocks.lists[0]?.products[0]);
      }),
    );

    act(() => {
      result.current.check.mutate({ productId: 'milk', checked: true });
    });
    await waitFor(() => {
      expect(checked()).toEqual([true, false]);
    });
    checkRemotely(1);
    act(() => {
      MockEventSource.send(event);
    });
    await new Promise((resolve) => {
      setTimeout(resolve, 30);
    });
    expect(loads).toBe(0);
    expect(checked()).toEqual([true, false]);

    saving.dispatchEvent(new Event('end'));
    await waitFor(() => {
      expect(checked()).toEqual([true, true]);
    });
    expect(loads).toBe(1);
  });

  it('tells when the list is gone, still showing it', async () => {
    const { result, mocks } = await setup();
    mocks.lists.splice(0);

    act(() => {
      MockEventSource.send(event);
    });

    await waitFor(() => {
      expect(result.current.gone).toBe(true);
    });
    expect(result.current.list.name).toBe('Weekend');
  });

  it('connects again after the server refused', async () => {
    await setup();
    vi.useFakeTimers();

    MockEventSource.refuse();
    expect(MockEventSource.connections.size).toBe(0);
    vi.advanceTimersByTime(15_000);

    expect(MockEventSource.connections.size).toBe(1);
  });
});
