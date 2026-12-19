import { redirectSignedIn, validateLoginSearch } from '@javel/shared-router';
import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/_public/login')({
  validateSearch: validateLoginSearch,
  beforeLoad: redirectSignedIn,
});
