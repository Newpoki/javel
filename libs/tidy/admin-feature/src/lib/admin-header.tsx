import { useTranslation } from '@javel/shared-i18n';
import { Button } from '@javel/shared-ui/components/button';
import { Link } from '@javel/tidy-router';
import { PlusIcon } from 'lucide-react';

const LINK_CLASS =
  'rounded-md px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground aria-[current=page]:bg-background aria-[current=page]:text-foreground aria-[current=page]:shadow-sm';

export type AdminHeaderProps = {
  /** Label of the button adding something to the list below. */
  addLabel: string;
  onAdd: () => void;
};

/** Top of the pages of the admin panel: switches between the rooms and the tasks, and adds one. */
export function AdminHeader({ addLabel, onAdd }: AdminHeaderProps) {
  const { t } = useTranslation('tidyAdmin');

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold">{t('title')}</h1>
        <p className="text-muted-foreground">{t('description')}</p>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <nav aria-label={t('sections')} className="flex gap-1 rounded-lg bg-muted p-1">
          <Link to="/admin/rooms" viewTransition={false} className={LINK_CLASS}>
            {t('rooms.title')}
          </Link>
          <Link to="/admin/tasks" viewTransition={false} className={LINK_CLASS}>
            {t('tasks.title')}
          </Link>
        </nav>
        <Button onClick={onAdd}>
          <PlusIcon aria-hidden />
          {addLabel}
        </Button>
      </div>
    </div>
  );
}
