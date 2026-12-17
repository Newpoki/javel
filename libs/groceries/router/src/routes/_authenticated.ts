import { requireSession } from '@javel/shared-router';
import { createFileRoute } from '@tanstack/react-router';

/** Pathless layout wrapping every page that requires a signed-in user. */
export const Route = createFileRoute('/_authenticated')({
  beforeLoad: requireSession,
});
