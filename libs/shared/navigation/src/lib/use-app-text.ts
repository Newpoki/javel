import { useTranslation } from '@javel/shared-i18n';

import type { AppId } from './apps.ts';

/** Translated name and description of an application. */
export function useAppText(id: AppId): { name: string; description: string } {
  const { t } = useTranslation('navigation');
  return { name: t(`apps.${id}.name`), description: t(`apps.${id}.description`) };
}
