// The router API is re-exported from here so that every import goes through
// this package, which registers the application's route tree: links,
// navigation and route APIs are then type-checked against the real routes.
export * from '@javel/shared-router';

export {
  createAppRouter,
  type AppRouter,
  type CreateAppRouterOptions,
  type RouterIds,
} from './router.ts';
