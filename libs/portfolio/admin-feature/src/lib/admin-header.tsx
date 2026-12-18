import { useTranslation } from '@javel/shared-i18n';
import { Link } from '@javel/shared-router';
import { Button } from '@javel/shared-ui/components/button';
import { ArrowLeftIcon, PlusIcon } from 'lucide-react';

import { useAdminPath } from './use-admin-path.ts';

export type AdminHeaderProps = {
  title: string;
  /** Page the back link leads to. */
  back: `/admin${string}`;
  /** Page where something can be added. */
  add?: `/admin${string}`;
};

/** Title of a page of the admin panel, with the way back. */
export function AdminHeader({ title, back, add }: AdminHeaderProps) {
  const { t } = useTranslation('portfolioAdmin');
  const adminPath = useAdminPath();

  return (
    <header className="flex flex-col gap-2">
      <Button variant="link" className="self-start px-0" asChild>
        <Link to={adminPath(back)}>
          <ArrowLeftIcon aria-hidden />
          {t('actions.back')}
        </Link>
      </Button>
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">{title}</h1>
        {add !== undefined && (
          <Button asChild>
            <Link to={adminPath(add)}>
              <PlusIcon aria-hidden />
              {t('actions.add')}
            </Link>
          </Button>
        )}
      </div>
    </header>
  );
}
