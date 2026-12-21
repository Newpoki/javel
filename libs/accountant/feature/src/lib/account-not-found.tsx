import { Link } from '@javel/accountant-router';
import { useTranslation } from '@javel/shared-i18n';
import { Button } from '@javel/shared-ui/components/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@javel/shared-ui/components/card';

/** Shown for an account that does not exist, or that is not shared with the user. */
export function AccountNotFound() {
  const { t } = useTranslation('accountant');

  return (
    <Card className="mx-auto max-w-md">
      <CardHeader>
        <CardTitle>
          <h1>{t('account.notFound.title')}</h1>
        </CardTitle>
        <CardDescription>{t('account.notFound.description')}</CardDescription>
      </CardHeader>
      <CardContent>
        <Button variant="outline" asChild>
          <Link to="/accounts">{t('account.back')}</Link>
        </Button>
      </CardContent>
    </Card>
  );
}
