import { useTranslation } from '@javel/shared-i18n';
import { Link } from '@javel/shared-router';
import { Button } from '@javel/shared-ui/components/button';
import { cn } from '@javel/shared-utils';
import { SettingsIcon } from 'lucide-react';
import type { MouseEventHandler } from 'react';

type SettingsLinkProps = {
  /** Path of the settings page. */
  to: string;
  className?: string;
  onClick?: MouseEventHandler<HTMLAnchorElement>;
};

/** Link to the settings page, shown next to the user rather than among the pages. */
export function SettingsLink({ to, className, onClick }: SettingsLinkProps) {
  const { t } = useTranslation('navigation');

  return (
    <Button variant="ghost" className={cn('justify-start', className)} asChild>
      <Link to={to} activeProps={{ 'aria-current': 'page' }} onClick={onClick}>
        <SettingsIcon aria-hidden />
        {t('nav.settings')}
      </Link>
    </Button>
  );
}
