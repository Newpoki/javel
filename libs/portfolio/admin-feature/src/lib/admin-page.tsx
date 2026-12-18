import { useTranslation } from '@javel/shared-i18n';
import { Link } from '@javel/shared-router';
import { Card, CardDescription, CardHeader, CardTitle } from '@javel/shared-ui/components/card';

import { useAdminPath } from './use-admin-path.ts';

const SECTIONS = ['projects', 'experiences'] as const;

/** Where the owner chooses what to edit. */
export function AdminPage() {
  const { t } = useTranslation('portfolioAdmin');
  const adminPath = useAdminPath();

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold">{t('title')}</h1>
        <p className="text-muted-foreground">{t('description')}</p>
      </div>
      <ul className="grid gap-4 sm:grid-cols-2">
        {SECTIONS.map((section) => (
          <li key={section}>
            <Card className="relative h-full transition-shadow focus-within:ring-ring hover:ring-foreground/30">
              <CardHeader>
                <CardTitle>
                  <h2>
                    <Link
                      to={adminPath(`/admin/${section}`)}
                      className="outline-none after:absolute after:inset-0"
                    >
                      {t(`${section}.title`)}
                    </Link>
                  </h2>
                </CardTitle>
                <CardDescription>{t(`${section}.description`)}</CardDescription>
              </CardHeader>
            </Card>
          </li>
        ))}
      </ul>
    </div>
  );
}
