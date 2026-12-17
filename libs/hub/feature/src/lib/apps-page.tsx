import { useTranslation } from '@javel/shared-i18n';
import { APP_ICONS, APP_IDS, appUrl, useAppText, type AppId } from '@javel/shared-navigation';
import { Card, CardDescription, CardHeader, CardTitle } from '@javel/shared-ui/components/card';

/** The applications the hub leads to: every one but the hub itself. */
export const HUB_APPS = APP_IDS.filter((id): id is Exclude<AppId, 'hub'> => id !== 'hub');

/** The applications, as cards opening each of them on its own (sub)domain. */
export function AppsPage() {
  const { t } = useTranslation('hub');

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold">{t('title')}</h1>
        <p className="text-muted-foreground">{t('description')}</p>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {HUB_APPS.map((id) => (
          <li key={id}>
            <AppCard id={id} />
          </li>
        ))}
      </ul>
    </div>
  );
}

/** An application: its icon, name and description, the whole card linking to it. */
function AppCard({ id }: { id: AppId }) {
  const { name, description } = useAppText(id);
  const Icon = APP_ICONS[id];

  return (
    <Card className="relative h-full transition-colors hover:bg-muted/50 has-[a:focus-visible]:ring-3 has-[a:focus-visible]:ring-ring/50">
      <CardHeader className="grid-cols-[auto_1fr] gap-x-3">
        <Icon className="row-span-2 size-8 text-primary" aria-hidden />
        <CardTitle>
          <h2>
            {/* The link covers the whole card. */}
            <a href={appUrl(id)} className="outline-none after:absolute after:inset-0">
              {name}
            </a>
          </h2>
        </CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
    </Card>
  );
}
