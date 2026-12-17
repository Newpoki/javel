import { useSignOut } from '@javel/auth-data';
import { useTranslation } from '@javel/shared-i18n';
import { useNavigate } from '@javel/shared-router';
import { Button } from '@javel/shared-ui/components/button';
import { LogOutIcon } from 'lucide-react';

export type SignOutButtonProps = {
  className?: string;
  /** Called once the user is signed out, before leaving the page. */
  onSignedOut?: () => void;
  /** Where to go once signed out: the login page by default; public applications prefer their home. */
  to?: string | undefined;
};

/** Signs the user out, then sends them to the login page (or `to`). */
export function SignOutButton({ className, onSignedOut, to }: SignOutButtonProps) {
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
            void navigate({ href: to ?? '/login' });
          },
        });
      }}
    >
      <LogOutIcon />
      {t('signOut')}
    </Button>
  );
}
