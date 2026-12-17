import { describe, expect, it } from 'vitest';

import { cn } from './cn.ts';

describe('cn', () => {
  it('joins class names', () => {
    expect(cn('flex', 'items-center')).toBe('flex items-center');
  });

  it('drops falsy values', () => {
    expect(cn('flex', false, null, undefined, 'gap-2')).toBe('flex gap-2');
  });

  it('lets the last conflicting tailwind utility win', () => {
    expect(cn('p-2 text-sm', 'p-4')).toBe('text-sm p-4');
  });
});
