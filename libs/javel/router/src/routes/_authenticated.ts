import { sessionQueryOptions } from '@javel/auth-data';
import { createFileRoute, redirect } from '@tanstack/react-router';

/** Pathless layout wrapping every page that requires a signed-in user. */
export const Route = createFileRoute('/_authenticated')({
  beforeLoad: async ({ context }) => {
    const session = await context.queryClient.ensureQueryData(sessionQueryOptions);
    if (session === null) {
      throw redirect({ to: '/login' });
    }
    return { session };
  },
});
