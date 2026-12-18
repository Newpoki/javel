import type { GroceryListEvent } from '@javel/groceries-utils';

/** Stands in for the browser's EventSource, missing from jsdom: tests play the server. */
export class MockEventSource extends EventTarget {
  static readonly CLOSED = 2;
  /** The connections currently open, or opening. */
  static readonly connections = new Set<MockEventSource>();

  readonly url: string;
  readyState = 0;

  constructor(url: string) {
    super();
    this.url = url;
    MockEventSource.connections.add(this);
  }

  close(): void {
    this.readyState = MockEventSource.CLOSED;
    MockEventSource.connections.delete(this);
  }

  /** Accepts every connection. */
  static open(): void {
    for (const connection of MockEventSource.connections) {
      connection.readyState = 1;
      connection.dispatchEvent(new Event('open'));
    }
  }

  /** Tells every connection that a list changed. */
  static send(event: GroceryListEvent): void {
    for (const connection of MockEventSource.connections) {
      connection.dispatchEvent(new MessageEvent('message', { data: JSON.stringify(event) }));
    }
  }

  /** Refuses every connection, as a server restarting. */
  static refuse(): void {
    for (const connection of MockEventSource.connections) {
      connection.close();
      connection.dispatchEvent(new Event('error'));
    }
  }
}
