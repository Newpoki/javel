import { describe, expect, it } from 'vitest';

import { diffTranslationKeys } from './index.tsx';

describe('diffTranslationKeys', () => {
  it('returns nothing when both files share the same keys', () => {
    expect(diffTranslationKeys({ a: 'x', b: { c: 'y' } }, { a: '1', b: { c: '2' } })).toEqual([]);
  });

  it('reports missing and extra nested keys', () => {
    expect(diffTranslationKeys({ a: 'x', b: { c: 'y' } }, { a: '1', b: { d: '2' } })).toEqual([
      'missing: b.c',
      'extra: b.d',
    ]);
  });
});
