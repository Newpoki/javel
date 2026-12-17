import { useTranslation } from '@javel/shared-i18n';
import { useRouter, type ErrorComponentProps } from '@javel/shared-router';
import { Button } from '@javel/shared-ui/components/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@javel/shared-ui/components/card';
import { CloudOffIcon, RotateCwIcon } from 'lucide-react';

/** Shown in place of a page whose data could not be loaded, with a way to try again. */
export function PageError({ reset }: ErrorComponentProps) {
  const { t } = useTranslation('navigation');
  const router = useRouter();

  return (
    <Card role="alert" className="mx-auto max-w-md items-center text-center">
      <CloudOffIcon className="size-10 text-muted-foreground" aria-hidden />
      <CardHeader className="w-full">
        <CardTitle>
          <h1>{t('pageError.title')}</h1>
        </CardTitle>
        <CardDescription>{t('pageError.description')}</CardDescription>
      </CardHeader>
      <CardContent>
        <Button
          variant="outline"
          onClick={() => {
            reset();
            void router.invalidate();
          }}
        >
          <RotateCwIcon aria-hidden />
          {t('pageError.retry')}
        </Button>
      </CardContent>
    </Card>
  );
}
