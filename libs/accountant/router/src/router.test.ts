import { createQueryClient } from '@javel/shared-data';

import { createAppRouter, type RouterIds } from './router.ts';

describe('createAppRouter', () => {
  it('declares every page of the Accountant app', () => {
    const router = createAppRouter({ queryClient: createQueryClient() });

    const expected: RouterIds[] = [
      '__root__',
      '/_public',
      '/_public/login',
      '/_public/settings',
      '/_authenticated',
      '/_authenticated/',
      '/_authenticated/accounts/',
      '/_authenticated/accounts/$accountId',
      '/_authenticated/accounts/$accountId_/cards',
      '/_authenticated/accounts/$accountId_/history',
      '/_authenticated/accounts/$accountId_/recurrences',
      '/_authenticated/accounts/$accountId_/tags',
    ];
    expect(Object.keys(router.routesById).toSorted()).toEqual(expected.toSorted());
  });
});
