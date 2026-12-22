import { useSyncExternalStore } from 'react';

import { appUrl, type AppId } from './apps.ts';

/** Address of an application as seen from `hostname`: `localhost` is the computer serving it. */
export function urlSeenFrom(url: string, hostname: string): string {
  const target = new URL(url);
  if (target.hostname !== 'localhost' || hostname === 'localhost') {
    return url;
  }
  target.hostname = hostname;
  return target.origin;
}

const subscribe = () => () => {};

/**
 * Gives the address to link to an application with. In development, a phone opens the apps by
 * the IP address of the computer: their links must keep it, as its own `localhost` has nothing.
 */
export function useAppUrl(): (id: AppId) => string {
  // The server rendering the portfolio does not know the address the browser uses.
  const hostname = useSyncExternalStore(
    subscribe,
    () => window.location.hostname,
    () => 'localhost',
  );
  return (id) => urlSeenFrom(appUrl(id), hostname);
}
