import { useTranslation } from '@javel/shared-i18n';
import { Card, CardContent } from '@javel/shared-ui/components/card';

/** Where the owner edits the portfolio; a placeholder for now. */
export function AdminPage() {
  const { t } = useTranslation('portfolioAdmin');

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold">{t('title')}</h1>
        <p className="text-muted-foreground">{t('description')}</p>
      </div>
      <Card>
        <CardContent>
          <p>{t('intro')}</p>
        </CardContent>
      </Card>
    </div>
  );
}
