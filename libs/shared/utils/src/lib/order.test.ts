import { orderedIdsSchema, sortByIds } from './order.ts';

describe('sortByIds', () => {
  it('follows the ids, the others coming last as they were', () => {
    const items = ['a', 'b', 'c', 'd'].map((id) => ({ id }));

    expect(sortByIds(items, ['d', 'missing', 'b']).map(({ id }) => id)).toEqual([
      'd',
      'b',
      'a',
      'c',
    ]);
  });
});

describe('orderedIdsSchema', () => {
  it('refuses an id given twice', () => {
    expect(orderedIdsSchema.safeParse(['a', 'b']).success).toBe(true);
    expect(orderedIdsSchema.safeParse(['a', 'a']).success).toBe(false);
  });
});
