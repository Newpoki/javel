import { PassThrough, type Readable } from 'node:stream';

import type { Audience, SharingUser } from '@javel/shared-utils/sharing';

/** Keeps the proxies from closing a connection nothing happens on. */
const HEARTBEAT_INTERVAL = 25_000;
/** Connections end after a while: the browser opens another, its session being checked again. */
const CONNECTION_LIFETIME = 60 * 60 * 1000;

/** What a response streaming events needs, for them to go through without delay. */
export const EVENT_STREAM_HEADERS = {
  'content-type': 'text/event-stream',
  // Proxies must neither keep nor compress the events, which would delay them.
  'cache-control': 'no-cache, no-transform',
  // Once the stream ends, the connection must not keep the server from stopping.
  connection: 'close',
} as const;

export type LiveEvents<Event> = {
  /** Opens a stream of server-sent events about what a user shares, until it is destroyed. */
  connect: (user: SharingUser) => Readable;
  /** Tells the connected people sharing something; does nothing when it is not shared. */
  publish: (audience: Audience, event: Event) => void;
  /** Ends every stream, for the server to stop. */
  close: () => void;
};

/**
 * Live updates of what users share, as server-sent events. Connections are kept in memory:
 * several API servers would need a relay between them.
 */
export function createLiveEvents<Event>(): LiveEvents<Event> {
  const connections = new Map<PassThrough, SharingUser>();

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
