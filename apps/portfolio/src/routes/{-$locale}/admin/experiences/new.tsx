import { NewExperiencePage } from '@javel/portfolio-admin-feature';
import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/{-$locale}/admin/experiences/new')({
  component: NewExperiencePage,
});
