import { sessionQueryOptions } from '@javel/auth-data';
import { createFileRoute, redirect } from '@tanstack/react-router';

export const Route = createFileRoute('/_public/login')({
  beforeLoad: async ({ context }) => {
    const session = await context.queryClient.ensureQueryData(sessionQueryOptions);
    if (session !== null) {
      throw redirect({ to: '/dashboard' });
    }
  },
});
