import { createQueryClient } from '@javel/shared-data';
import {
  createMemoryHistory,
  createRootRouteWithContext,
  createRoute,
  Outlet,
  RouterProvider,
} from '@tanstack/react-router';
import { act, render, screen } from '@testing-library/react';

import { createAppRouter } from './create-app-router.ts';
import { pageTransition } from './page-transitions.ts';
import type { RouterContext } from './router-context.ts';

describe('pageTransition', () => {
  it.each([
    ['/accounts', 0, '/accounts/1', 1, 'page-forward'],
    ['/accounts/1', 1, '/accounts/1/tags', 2, 'page-forward'],
    // The arrow of a page is a link, which adds to the history.
    ['/accounts/1', 1, '/accounts', 2, 'page-back'],
    ['/accounts/1', 1, '/accounts', 0, 'page-back'],
    ['/accounts/1', 1, '/settings', 2, 'page-forward'],
    ['/settings', 2, '/accounts/1', 1, 'page-back'],
    ['/accounts/1', 1, '/accounts/12', 2, 'page-forward'],
  ])('goes from %s (%i) to %s (%i) with %s', (from, fromIndex, to, toIndex, expected) => {
    expect(
      pageTransition({ pathname: from, index: fromIndex }, { pathname: to, index: toIndex }),
    ).toBe(expected);
  });
});

describe('enablePageTransitions', () => {
  /** The types of the transitions started. */
  let started: unknown[];
  let media: string[];
  let slowPage: Promise<void>;

  beforeEach(() => {
    started = [];
    media = ['(hover: none) and (pointer: coarse)'];
    slowPage = Promise.resolve();
    vi.stubGlobal('CSS', { supports: () => true });
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: media.includes(query) }));
    vi.stubGlobal('scrollTo', () => undefined);
    Object.assign(document, {
      startViewTransition: ({ update, types }: { update: () => Promise<void>; types: unknown }) => {
        started.push(types);
        return { updateCallbackDone: update() };
      },
    });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    Reflect.deleteProperty(document, 'startViewTransition');
  });

  async function renderApp() {
    const root = createRootRouteWithContext<RouterContext>()({ component: Outlet });
    const page = (path: string) =>
      createRoute({ getParentRoute: () => root, path, component: () => <p>{path}</p> });
    const one = createRoute({
      getParentRoute: () => root,
      path: '/accounts/one',
      component: () => (
        <div>
          <p>one</p>
          <Outlet />
        </div>
      ),
    });
    const drawer = createRoute({
      getParentRoute: () => one,
      path: 'drawer',
      component: () => <p>drawer</p>,
    });
    const slow = createRoute({
      getParentRoute: () => root,
      path: '/accounts/slow',
      loader: () => slowPage,
      component: () => <p>slow</p>,
      pendingComponent: () => <p>skeleton</p>,
      pendingMs: 0,
      pendingMinMs: 0,
    });
    const router = createAppRouter(
      root.addChildren([page('/accounts'), one.addChildren([drawer]), slow]),
      { queryClient: createQueryClient() },
      { history: createMemoryHistory({ initialEntries: ['/accounts'] }) },
    );
    render(<RouterProvider router={router} />);
    await screen.findByText('/accounts');
    const goTo = (href: string) =>
      act(async () => {
        await router.navigate({ href });
      });
    return { router, goTo };
  }

  it('slides to a page, then back', async () => {
    const { goTo } = await renderApp();
    expect(started).toEqual([]);

    await goTo('/accounts/one');
    await goTo('/accounts');

    expect(started).toEqual([['page-forward'], ['page-back']]);
  });

  it('stays still when only the search changes', async () => {
    const { goTo } = await renderApp();
    await goTo('/accounts?view=transactions');

    expect(started).toEqual([]);
  });

  it.each([
    ['with a mouse', []],
    [
      'on devices asking for less motion',
      ['(hover: none) and (pointer: coarse)', '(prefers-reduced-motion: reduce)'],
    ],
  ])('stays still %s', async (_, queries) => {
    media = queries;
    const { goTo } = await renderApp();
    await goTo('/accounts/one');

    expect(started).toEqual([]);
  });

  it('stays still after a swipe the browser has animated, only once', async () => {
    const { goTo } = await renderApp();
    window.dispatchEvent(
      Object.assign(new PopStateEvent('popstate'), { hasUAVisualTransition: true }),
    );
    await goTo('/accounts/one');
    expect(started).toEqual([]);

    await goTo('/accounts');
    expect(started).toEqual([['page-back']]);
  });

  it('does not slide a page in place of its own skeleton', async () => {
    const { goTo } = await renderApp();
    const load = vi.fn<() => void>();
    slowPage = new Promise((resolve) => {
      load.mockImplementation(resolve);
    });
    const navigation = goTo('/accounts/slow');
    await screen.findByText('skeleton');
    load();
    await navigation;

    expect(await screen.findByText('slow')).toBeInTheDocument();
    expect(started).toEqual([]);
  });

  it('stays still when a route opens inside the page, then closes', async () => {
    const { goTo } = await renderApp();
    await goTo('/accounts/one');
    started = [];

    await goTo('/accounts/one/drawer');
    expect(screen.getByText('drawer')).toBeInTheDocument();
    await goTo('/accounts/one');

    expect(started).toEqual([]);
  });

  it('stays still when a navigation asks for it', async () => {
    const { router } = await renderApp();
    await act(async () => {
      await router.navigate({ href: '/accounts/one', viewTransition: false });
    });

    expect(started).toEqual([]);
  });
});
