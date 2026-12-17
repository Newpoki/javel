import { useTranslation } from '@javel/shared-i18n';

/** Creates a grocery list. */
export function NewGroceryListPage() {
  const { t } = useTranslation('groceries');

  return <h1 className="text-2xl font-semibold">{t('new.title')}</h1>;
}
