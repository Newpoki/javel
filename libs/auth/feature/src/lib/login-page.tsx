import { useSignInWithGoogle } from '@javel/auth-data';
import { useTranslation } from '@javel/shared-i18n';
import { Button } from '@javel/shared-ui/components/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@javel/shared-ui/components/card';
import { LogInIcon } from 'lucide-react';

export function LoginPage() {
  const { t } = useTranslation('auth');
  const signIn = useSignInWithGoogle();
  // Stays pending until the browser has left for Google.
  const redirecting = signIn.isPending || signIn.isSuccess;

  return (
    <Card className="mx-auto max-w-sm">
      <CardHeader>
        <CardTitle>
          <h1>{t('login.title')}</h1>
        </CardTitle>
        <CardDescription>{t('login.description')}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <Button
          className="w-full"
          disabled={redirecting}
          onClick={() => {
            signIn.mutate();
          }}
        >
          <LogInIcon />
          {redirecting ? t('login.redirecting') : t('login.google')}
        </Button>
        {signIn.isError && (
          <p role="alert" className="text-sm text-destructive">
            {t('login.error')}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
