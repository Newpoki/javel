import { useTranslation } from '@javel/shared-i18n';
import { Button } from '@javel/shared-ui/components/button';

/** Shown in a drawer whose choices could not be loaded. */
export function CatalogError({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation('tidy');

  return (
    <div role="alert" className="flex flex-col items-start gap-3">
      <p>{t('catalog.failed')}</p>
      <Button type="button" variant="outline" onClick={onRetry}>
        {t('catalog.retry')}
      </Button>
    </div>
  );
}
