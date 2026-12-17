import { useSignOut } from '@javel/auth-data';
import { useNavigate } from '@javel/javel-router';
import { useTranslation } from '@javel/shared-i18n';
import { Button } from '@javel/shared-ui/components/button';
import { LogOutIcon } from 'lucide-react';

/** Signs the user out, then sends them back to the login page. */
export function SignOutButton() {
  const { t } = useTranslation('auth');
  const navigate = useNavigate();
  const signOut = useSignOut();

  return (
    <Button
      variant="ghost"
      size="sm"
      disabled={signOut.isPending}
      onClick={() => {
        signOut.mutate(undefined, {
          onSuccess: () => {
            void navigate({ to: '/login' });
          },
        });
      }}
    >
      <LogOutIcon />
      {t('signOut')}
    </Button>
  );
}
