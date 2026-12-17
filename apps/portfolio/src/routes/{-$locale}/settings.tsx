import { SettingsPage } from '@javel/settings-feature';
import { SettingsPageSkeleton } from '@javel/settings-feature/skeletons';
import { createFileRoute } from '@tanstack/react-router';

import { privatePageHead } from '../../page-head.ts';

export const Route = createFileRoute('/{-$locale}/settings')({
  loader: async ({ context }) => {
    await context.i18n.loadNamespaces('settings');
    return context.i18n.t('title', { ns: 'settings' });
  },
  head: ({ loaderData }) => privatePageHead(loaderData),
  component: SettingsPage,
  pendingComponent: SettingsPageSkeleton,
});
