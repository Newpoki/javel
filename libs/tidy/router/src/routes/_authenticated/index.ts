import { createFileRoute, redirect } from '@tanstack/react-router';

/** The application opens on the houses. */
export const Route = createFileRoute('/_authenticated/')({
  beforeLoad: () => {
    throw redirect({ to: '/houses', replace: true });
  },
});
