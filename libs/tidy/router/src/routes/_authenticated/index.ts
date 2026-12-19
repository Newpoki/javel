import { createFileRoute, redirect } from '@tanstack/react-router';

/** The application opens on the rooms. */
export const Route = createFileRoute('/_authenticated/')({
  beforeLoad: () => {
    throw redirect({ to: '/rooms', replace: true });
  },
});
