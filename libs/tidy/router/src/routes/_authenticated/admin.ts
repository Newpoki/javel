import { requireAdmin } from '@javel/shared-router';
import { catalogQueryOptions } from '@javel/tidy-data';
import { createFileRoute } from '@tanstack/react-router';

/** Parent of the pages editing the catalogue, for administrators only (`ADMIN_EMAILS` on the API). */
export const Route = createFileRoute('/_authenticated/admin')({
  beforeLoad: requireAdmin,
  loader: async ({ context }) => {
    await context.queryClient.ensureQueryData(catalogQueryOptions);
  },
});
