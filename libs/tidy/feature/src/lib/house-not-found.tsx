import { useTranslation } from '@javel/shared-i18n';
import { Button } from '@javel/shared-ui/components/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@javel/shared-ui/components/card';
import { Link } from '@javel/tidy-router';

/** Shown for a house that does not exist or belongs to someone else. */
export function HouseNotFound() {
  const { t } = useTranslation('tidy');

  return (
    <Card className="mx-auto max-w-md">
      <CardHeader>
        <CardTitle>
          <h1>{t('house.notFound.title')}</h1>
        </CardTitle>
        <CardDescription>{t('house.notFound.description')}</CardDescription>
      </CardHeader>
      <CardContent>
        <Button variant="outline" asChild>
          <Link to="/houses">{t('house.back')}</Link>
        </Button>
      </CardContent>
    </Card>
  );
}
