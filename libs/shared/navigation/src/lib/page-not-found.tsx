import { useTranslation } from '@javel/shared-i18n';
import { Link } from '@javel/shared-router';
import { Button } from '@javel/shared-ui/components/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@javel/shared-ui/components/card';
import { FileQuestionIcon } from 'lucide-react';

/** Shown for an address matching no page, with a way back home. */
export function PageNotFound() {
  const { t } = useTranslation('navigation');

  return (
    <Card className="mx-auto max-w-md items-center text-center">
      <FileQuestionIcon className="size-10 text-muted-foreground" aria-hidden />
      <CardHeader className="w-full">
        <CardTitle>
          <h1>{t('pageNotFound.title')}</h1>
        </CardTitle>
        <CardDescription>{t('pageNotFound.description')}</CardDescription>
      </CardHeader>
      <CardContent>
        <Button variant="outline" asChild>
          <Link to="/">{t('pageNotFound.back')}</Link>
        </Button>
      </CardContent>
    </Card>
  );
}
