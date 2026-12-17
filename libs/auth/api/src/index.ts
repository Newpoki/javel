export { authRoutes, type AuthRoutesOptions } from './lib/auth-routes.ts';
export {
  createAuth,
  prismaDatabase,
  type Auth,
  type CreateAuthOptions,
} from './lib/create-auth.ts';
export {
  createAuthenticate,
  type Authenticate,
  type AuthenticatedUser,
  type SessionReader,
} from './lib/authenticate.ts';
