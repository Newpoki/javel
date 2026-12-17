import { useTranslation } from '@javel/shared-i18n';

/** The grocery lists the user can access. */
export function GroceryListsPage() {
  const { t } = useTranslation('groceries');

  return <h1 className="text-2xl font-semibold">{t('lists.title')}</h1>;
}
