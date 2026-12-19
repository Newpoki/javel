import { hashKey, useQueryClient, type QueryKey } from '@tanstack/react-query';
import { useEffect } from 'react';

/** Wait before connecting again when the server refused, e.g. while it restarts. */
const RETRY_DELAY = 15_000;

function parseJson(data: unknown): unknown {
  try {
    return JSON.parse(String(data));
  } catch {
    return undefined;
  }
}

export type UseLiveEventsOptions = {
  /** The route streaming the events. */
  url: string;
  enabled: boolean;
  /** What anything missed may have changed. */
  allKey: QueryKey;
  /** What an event, as received, makes outdated. To define once, outside of the component. */
  keysOf: (event: unknown) => readonly QueryKey[];
};

/**
 * Keeps the queries up to date with what others do to what is shared, while `enabled`: the
 * server tells what changed, and it is loaded again. To enable only when something on screen is
 * shared, for nobody else to hold a connection.
 */
export function useLiveEvents({ url, enabled, allKey, keysOf }: UseLiveEventsOptions): void {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!enabled) {
      return undefined;
    }
    let source: EventSource | undefined;
    let retry: ReturnType<typeof setTimeout> | undefined;
    /** What to load again, each once. */
    const outdated = new Map<string, QueryKey>();
    const markOutdated = (queryKey: QueryKey) => {
      outdated.set(hashKey(queryKey), queryKey);
    };

    // Loading anything while a change of the user is on its way would undo it on screen.
    const refresh = () => {
      if (queryClient.isMutating() > 0) {
        return;
      }
      for (const queryKey of outdated.values()) {
        void queryClient.invalidateQueries({ queryKey });
      }
      outdated.clear();
    };

    const disconnect = () => {
      clearTimeout(retry);
      source?.close();
    };
    const connect = () => {
      disconnect();
      const connection = new EventSource(url);
      source = connection;
      connection.addEventListener('open', () => {
        // Changes may have been missed while disconnected.
        markOutdated(allKey);
        refresh();
      });
      connection.addEventListener('message', ({ data }) => {
        for (const queryKey of keysOf(parseJson(data))) {
          markOutdated(queryKey);
        }
        refresh();
      });
      connection.addEventListener('error', () => {
        // The browser connects again by itself, unless the server answered with an error.
        if (connection.readyState === EventSource.CLOSED) {
          clearTimeout(retry);
          retry = setTimeout(connect, RETRY_DELAY);
        }
      });
    };
    const onVisibilityChange = () => {
      // Phones cut the connections of hidden pages, sometimes without telling them.
      if (document.visibilityState === 'visible') {
        connect();
      }
    };

    connect();
    document.addEventListener('visibilitychange', onVisibilityChange);
    const unsubscribe = queryClient.getMutationCache().subscribe((event) => {
      if (event.type === 'updated' && event.action.type === 'error') {
        // It went back to what it was before the change, without what others did since.
        markOutdated(allKey);
      }
      if (outdated.size > 0) {
        refresh();
      }
    });
    return () => {
      disconnect();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      unsubscribe();
    };
  }, [allKey, enabled, keysOf, queryClient, url]);
}
