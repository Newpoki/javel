import { createQueryClient, QueryClientProvider } from '@javel/shared-data';
import type { HistoryEntry, TidyRoom } from '@javel/tidy-utils';
import { act, renderHook, waitFor } from '@testing-library/react';
import { delay, http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import type { ReactNode } from 'react';

import { createTidyMocks } from '../mocks/handlers.ts';
import { useCompleteTask, useDeleteTask, useUpdateTask } from './tidy-mutations.ts';
import { historyInfiniteQueryOptions, roomsQueryOptions, useHistory } from './tidy-queries.ts';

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

const LAST = '2026-12-01T10:00:00.000Z';
const rooms: TidyRoom[] = [
  {
    id: 'kitchen-1',
    houseId: 'home',
    roomTypeId: 'kitchen',
    name: { fr: 'Cuisine', en: 'Kitchen' },
    tasks: [
      {
        id: 'oven',
        presetId: 'clean-oven',
        name: { fr: 'Four', en: 'Oven' },
        frequency: { every: 1, unit: 'MONTH' },
        difficulty: 'HARD',
        lastDoneAt: LAST,
        pointsFrom: LAST,
      },
    ],
  },
  {
    id: 'garage-1',
    houseId: 'home',
    roomTypeId: 'garage',
    name: { fr: 'Garage', en: 'Garage' },
    tasks: [],
  },
];

async function setup() {
  server.use(...createTidyMocks({ rooms }).handlers);
  const queryClient = createQueryClient();
  await queryClient.ensureQueryData(roomsQueryOptions);
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  const tasks = () =>
    queryClient.getQueryData(roomsQueryOptions.queryKey)?.map((room) => room.tasks);
  return { wrapper, tasks };
}

describe('useCompleteTask', () => {
  it('shows the cleaning at once, and undoes it when the API refuses', async () => {
    const { wrapper, tasks } = await setup();
    server.use(
      http.post('/api/tidy/tasks/:id/completions', async () => {
        await delay(50);
        return HttpResponse.json({ code: 'TASK_NOT_FOUND' }, { status: 404 });
      }),
    );
    const { result } = renderHook(() => useCompleteTask(), { wrapper });

    const doneAt = new Date('2026-12-10T10:00:00.000Z');
    act(() => {
      result.current.mutate({ taskId: 'oven', doneAt });
    });

    await waitFor(() => {
      expect(tasks()?.[0]?.[0]?.lastDoneAt).toBe(doneAt.toISOString());
    });
    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });
    expect(tasks()?.[0]?.[0]?.lastDoneAt).toBe(LAST);
  });
});

describe('useUpdateTask', () => {
  it('moves the task to its new room', async () => {
    const { wrapper, tasks } = await setup();
    const { result } = renderHook(() => useUpdateTask('oven'), { wrapper });

    await act(() =>
      result.current.mutateAsync({
        name: 'Four',
        locale: 'fr',
        roomId: 'garage-1',
        frequency: { every: 2, unit: 'DAY' },
        difficulty: 'HARD',
      }),
    );

    await waitFor(() => {
      expect(tasks()?.map((list) => list.length)).toEqual([0, 1]);
    });
  });
});

describe('useDeleteTask', () => {
  it('takes the task out of its room', async () => {
    const { wrapper, tasks } = await setup();
    const { result } = renderHook(() => useDeleteTask(), { wrapper });

    await act(() => result.current.mutateAsync('oven'));

    expect(tasks()).toEqual([[], []]);
  });
});

describe('useHistory', () => {
  it('loads a hundred entries at a time, and keeps only the first ones once left', async () => {
    const history = Array.from({ length: 150 }, (_, index): HistoryEntry => ({
      id: `entry-${String(index).padStart(3, '0')}`,
      taskName: { fr: 'Four', en: 'Oven' },
      difficulty: 'EASY' as const,
      points: 1,
      roomId: null,
      roomName: { fr: 'Cuisine', en: 'Kitchen' },
      house: null,
      // All at once: their ids alone tell them apart.
      doneAt: LAST,
      doneBy: null,
      canDelete: true,
    }));
    server.use(...createTidyMocks({ history }).handlers);
    const queryClient = createQueryClient();
    await queryClient.ensureInfiniteQueryData(historyInfiniteQueryOptions);
    const { result, unmount } = renderHook(useHistory, {
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
      ),
    });
    const ids = () => result.current.data.pages.map((page) => page.items.map(({ id }) => id));
    expect(ids().map((page) => page.length)).toEqual([100]);

    await act(() => result.current.fetchNextPage());

    await waitFor(() => {
      expect(ids().map((page) => page.length)).toEqual([100, 50]);
    });
    expect(new Set(ids().flat()).size).toBe(150);
    expect(result.current.hasNextPage).toBe(false);

    unmount();
    expect(queryClient.getQueryData(historyInfiniteQueryOptions.queryKey)?.pages).toHaveLength(1);
  });
});
