import { createQueryClient } from '@javel/shared-data';

import { createAppRouter, type RouterIds } from './router.ts';

describe('createAppRouter', () => {
  it('declares every page of the application', () => {
    const router = createAppRouter({ queryClient: createQueryClient() });

    const expected: RouterIds[] = [
      '__root__',
      '/_public',
      '/_public/',
      '/_public/login',
      '/_public/settings',
      '/_authenticated',
      '/_authenticated/dashboard',
      '/_authenticated/groceries/',
      '/_authenticated/groceries/new',
      '/_authenticated/groceries/$groceryListId',
      '/_authenticated/sw-coupon',
    ];
    expect(Object.keys(router.routesById).toSorted()).toEqual(expected.toSorted());
  });
});
