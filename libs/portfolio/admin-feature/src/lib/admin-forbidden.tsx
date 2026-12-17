import { useTranslation } from '@javel/shared-i18n';
import { Link } from '@javel/shared-router';
import { Button } from '@javel/shared-ui/components/button';
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@javel/shared-ui/components/card';
import { ShieldXIcon } from 'lucide-react';

/** Shown to signed-in users who are not the owner of the portfolio. */
export function AdminForbidden() {
  const { t } = useTranslation('portfolioAdmin');

  return (
    <Card className="items-center text-center" role="alert">
      <ShieldXIcon className="size-10 text-muted-foreground" aria-hidden />
      <CardHeader className="w-full">
        <CardTitle>
          <h1>{t('forbidden.title')}</h1>
        </CardTitle>
        <CardDescription>{t('forbidden.description')}</CardDescription>
      </CardHeader>
      <CardFooter>
        <Button variant="outline" asChild>
          <Link to="/">{t('forbidden.back')}</Link>
        </Button>
      </CardFooter>
    </Card>
  );
}
