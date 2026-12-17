/**
 * Mocks the API in the browser with MSW when `VITE_ENABLE_MSW` is `true`
 * (see `pnpm dev:mock`). Both checks are replaced at build time, so production
 * bundles contain neither the handlers nor the service worker.
 */
export async function enableMocking(): Promise<void> {
  if (!import.meta.env.DEV || import.meta.env.VITE_ENABLE_MSW !== 'true') {
    return;
  }
  const [{ network }, { authHandlers }] = await Promise.all([
    import('virtual:msw'),
    import('@javel/auth-data/mocks'),
  ]);
  network.configure({ handlers: authHandlers });
  await network.enable();
}
