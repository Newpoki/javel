import { NewProjectPage } from '@javel/portfolio-admin-feature';
import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/{-$locale}/admin/projects/new')({
  component: NewProjectPage,
});
