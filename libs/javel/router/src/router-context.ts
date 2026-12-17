import type { QueryClient } from '@javel/shared-data';

/** Dependencies available to every route's `beforeLoad` and `loader`. */
export type RouterContext = {
  queryClient: QueryClient;
};
