import { createQueryClient } from '@javel/shared-data';

import { createAppRouter, type RouterIds } from './router.ts';

describe('createAppRouter', () => {
  it('declares every page of the Tidy app', () => {
    const router = createAppRouter({ queryClient: createQueryClient() });

    const expected: RouterIds[] = [
      '__root__',
      '/_public',
      '/_public/login',
      '/_public/settings',
      '/_authenticated',
      '/_authenticated/',
      '/_authenticated/houses/',
      '/_authenticated/houses/$houseId/',
      '/_authenticated/houses/$houseId/rooms/$roomId',
      '/_authenticated/houses/$houseId/rooms/$roomId/tasks/$taskId',
      '/_authenticated/history',
      '/_authenticated/admin',
      '/_authenticated/admin/',
      '/_authenticated/admin/rooms',
      '/_authenticated/admin/tasks',
    ];
    expect(Object.keys(router.routesById).toSorted()).toEqual(expected.toSorted());
  });
});
