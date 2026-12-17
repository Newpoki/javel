import { LoginPage } from '@javel/auth-feature';
import { LoginPageSkeleton } from '@javel/auth-feature/skeletons';
import { redirectSignedIn, validateLoginSearch } from '@javel/shared-router';
import { createFileRoute } from '@tanstack/react-router';

import { privatePageHead } from '../../page-head.ts';

export const Route = createFileRoute('/{-$locale}/login')({
  // The session lives in the browser: the guard runs there, not on the server.
  ssr: false,
  validateSearch: validateLoginSearch,
  beforeLoad: redirectSignedIn,
  loader: ({ context }) => context.i18n.t('login.title', { ns: 'auth' }),
  head: ({ loaderData }) => privatePageHead(loaderData),
  component: LoginPage,
  pendingComponent: LoginPageSkeleton,
});
