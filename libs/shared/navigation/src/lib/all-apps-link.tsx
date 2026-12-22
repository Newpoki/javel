import { useTranslation } from '@javel/shared-i18n';
import { Button } from '@javel/shared-ui/components/button';
import { cn } from '@javel/shared-utils';
import { LayoutGridIcon } from 'lucide-react';
import type { MouseEventHandler } from 'react';

import { useAppUrl } from './use-app-url.ts';

type AllAppsLinkProps = {
  className?: string;
  onClick?: MouseEventHandler<HTMLAnchorElement>;
};

/** Link to the hub, which lists every application; it lives on another domain. */
export function AllAppsLink({ className, onClick }: AllAppsLinkProps) {
  const { t } = useTranslation('navigation');
  const appUrl = useAppUrl();

  return (
    <Button variant="ghost" className={cn('justify-start', className)} asChild>
      <a href={appUrl('hub')} onClick={onClick}>
        <LayoutGridIcon aria-hidden />
        <span>{t('nav.allApps')}</span>
      </a>
    </Button>
  );
}
