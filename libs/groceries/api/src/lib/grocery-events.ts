import { PassThrough, type Readable } from 'node:stream';

import type { GroceryListEvent } from '@javel/groceries-utils';

import type { GroceryListAudience, GroceryUser } from './repository.ts';

/** Keeps the proxies from closing a connection nothing happens on. */
const HEARTBEAT_INTERVAL = 25_000;
/** Connections end after a while: the browser opens another, its session being checked again. */
const CONNECTION_LIFETIME = 60 * 60 * 1000;

export type GroceryEvents = {
  /** Opens a stream of server-sent events about the lists of a user, until it is destroyed. */
  connect: (user: GroceryUser) => Readable;
  /** Tells the connected people of a shared list about it; does nothing when it is not shared. */
  publish: (audience: GroceryListAudience, event: GroceryListEvent) => void;
  /** Ends every stream, for the server to stop. */
  close: () => void;
};

/**
 * Live updates of the shared lists, as server-sent events. Connections are kept in memory:
 * several API servers would need a relay between them.
 */
export function createGroceryEvents(): GroceryEvents {
  const connections = new Map<PassThrough, GroceryUser>();

  return {
    connect(user) {
      const stream = new PassThrough();
      const heartbeat = setInterval(() => {
        stream.write(': still here\n\n');
      }, HEARTBEAT_INTERVAL);
      const expiry = setTimeout(() => {
        stream.end();
      }, CONNECTION_LIFETIME);
      const forget = () => {
        clearInterval(heartbeat);
        clearTimeout(expiry);
        connections.delete(stream);
      };
      stream.once('finish', forget);
      stream.once('close', forget);
      connections.set(stream, user);
      // Sends the headers at once, which tells the browser that it is connected.
      stream.write('retry: 3000\n\n');
      return stream;
    },

    publish({ ownerId, emails }, event) {
      if (emails.length === 0) {
        return;
      }
      for (const [stream, { id, email }] of connections) {
        if (id === ownerId || (email !== null && emails.includes(email))) {
          stream.write(`data: ${JSON.stringify(event)}\n\n`);
        }
      }
    },

    close() {
      for (const stream of connections.keys()) {
        stream.end();
      }
    },
  };
}
