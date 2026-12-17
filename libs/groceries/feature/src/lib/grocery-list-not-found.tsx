import { Link } from '@javel/javel-router';
import { useTranslation } from '@javel/shared-i18n';
import { Button } from '@javel/shared-ui/components/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@javel/shared-ui/components/card';

/** Shown for a list that does not exist or belongs to someone else. */
export function GroceryListNotFound() {
  const { t } = useTranslation('groceries');

  return (
    <Card className="mx-auto max-w-md">
      <CardHeader>
        <CardTitle>
          <h1>{t('notFound.title')}</h1>
        </CardTitle>
        <CardDescription>{t('notFound.description')}</CardDescription>
      </CardHeader>
      <CardContent>
        <Button variant="outline" asChild>
          <Link to="/groceries">{t('notFound.back')}</Link>
        </Button>
      </CardContent>
    </Card>
  );
}
