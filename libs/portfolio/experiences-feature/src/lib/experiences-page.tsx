import { useTranslation } from '@javel/shared-i18n';
import { Card, CardContent } from '@javel/shared-ui/components/card';

/** The experiences page of the portfolio; its content is a placeholder for now. */
export function ExperiencesPage() {
  const { t } = useTranslation('portfolioExperiences');

  return (
    <article className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold">{t('title')}</h1>
        <p className="text-muted-foreground">{t('description')}</p>
      </header>
      <Card>
        <CardContent>
          <p>{t('intro')}</p>
        </CardContent>
      </Card>
    </article>
  );
}
