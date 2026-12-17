import { useTranslation } from '@javel/shared-i18n';
import { Card, CardHeader, CardTitle } from '@javel/shared-ui/components/card';

export function SwCodePage() {
  const { t } = useTranslation('swCode');

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h1>{t('title')}</h1>
        </CardTitle>
      </CardHeader>
    </Card>
  );
}
