import { useSignOut } from '@javel/auth-data';
import { useNavigate } from '@javel/javel-router';
import { useTranslation } from '@javel/shared-i18n';
import { Button } from '@javel/shared-ui/components/button';
import { LogOutIcon } from 'lucide-react';

export type SignOutButtonProps = {
  className?: string;
  /** Called once the user is signed out, before going to the login page. */
  onSignedOut?: () => void;
};

/** Signs the user out, then sends them back to the login page. */
export function SignOutButton({ className, onSignedOut }: SignOutButtonProps) {
  const { t } = useTranslation('auth');
  const navigate = useNavigate();
  const signOut = useSignOut();

  return (
    <Button
      variant="outline"
      className={className}
      disabled={signOut.isPending}
      onClick={() => {
        signOut.mutate(undefined, {
          onSuccess: () => {
            onSignedOut?.();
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
