import type { QueryClient } from '@javel/shared-data';

/** Dependencies available to every route's `beforeLoad` and `loader`, in every application. */
export type RouterContext = {
  queryClient: QueryClient;
};
