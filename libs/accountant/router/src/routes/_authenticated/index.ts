import { createFileRoute, redirect } from '@tanstack/react-router';

/** The application opens on the accounts. */
export const Route = createFileRoute('/_authenticated/')({
  beforeLoad: () => {
    throw redirect({ to: '/accounts', replace: true });
  },
});
