import { useSignOut } from '@javel/auth-data';
import { useNavigate } from '@javel/javel-router';
import { useTranslation } from '@javel/shared-i18n';
import { Button } from '@javel/shared-ui/components/button';
import { LogOutIcon } from 'lucide-react';

export type SignOutButtonProps = {
  className?: string;
  /** Called once the user is signed out, before leaving the page. */
  onSignedOut?: () => void;
  /** Where to go once signed out: the login page by default; public applications prefer their home. */
  to?: string;
};

/** Signs the user out, then sends them to the login page (or `to`). */
export function SignOutButton({ className, onSignedOut, to = '/login' }: SignOutButtonProps) {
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
            void navigate({ href: to });
          },
        });
      }}
    >
      <LogOutIcon />
      {t('signOut')}
    </Button>
  );
}
