import { createQueryClient } from '@javel/shared-data';

import { createAppRouter, type RouterIds } from './router.ts';

describe('createAppRouter', () => {
  it('declares every page of the groceries app', () => {
    const router = createAppRouter({ queryClient: createQueryClient() });

    const expected: RouterIds[] = [
      '__root__',
      '/_public',
      '/_public/login',
      '/_public/settings',
      '/_authenticated',
      '/_authenticated/',
      '/_authenticated/new',
      '/_authenticated/$groceryListId',
    ];
    expect(Object.keys(router.routesById).toSorted()).toEqual(expected.toSorted());
  });
});
