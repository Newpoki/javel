import { describe, expect, it } from 'vitest';

import { createQueryClient } from './query-client.ts';

describe('createQueryClient', () => {
  it('creates independent clients with the application defaults', () => {
    const first = createQueryClient();
    const second = createQueryClient();

    expect(first).not.toBe(second);
    expect(first.getDefaultOptions().queries).toMatchObject({ staleTime: 60_000, retry: 1 });
  });
});
