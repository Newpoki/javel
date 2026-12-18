import { groceryListEventSchema } from '@javel/groceries-utils';
import { hashKey, useQueryClient, type QueryKey } from '@tanstack/react-query';
import { useEffect } from 'react';

import { groceryKeys } from './grocery-queries.ts';

const EVENTS_URL = '/api/grocery-lists/events';
/** Wait before connecting again when the server refused, e.g. while it restarts. */
const RETRY_DELAY = 15_000;

function parseEvent(data: unknown) {
  try {
    return groceryListEventSchema.safeParse(JSON.parse(String(data))).data;
  } catch {
    return undefined;
  }
}

/**
 * Keeps the lists up to date with what others do to those shared, while `enabled`: the server
 * tells which list changed, and it is loaded again. To enable only when a list on screen is
 * shared, for nobody else to hold a connection.
 */
export function useGroceryListEvents(enabled: boolean): void {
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

    // Loading a list while a change of the user is on its way would undo it on screen.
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
      const connection = new EventSource(EVENTS_URL);
      source = connection;
      connection.addEventListener('open', () => {
        // Changes may have been missed while disconnected.
        markOutdated(groceryKeys.all);
        refresh();
      });
      connection.addEventListener('message', ({ data }) => {
        const event = parseEvent(data);
        if (event !== undefined) {
          markOutdated(groceryKeys.list(event.groceryListId));
          markOutdated(groceryKeys.lists());
          refresh();
        }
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
        // The list went back to what it was before the change, without what others did since.
        markOutdated(groceryKeys.all);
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
  }, [enabled, queryClient]);
}
