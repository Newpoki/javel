import { useTranslation } from '@javel/shared-i18n';
import { Button } from '@javel/shared-ui/components/button';
import { UserPlusIcon } from 'lucide-react';

/** Icon button of the options of a list, opening the drawer which shares it. */
export function ShareListButton({ onClick }: { onClick: () => void }) {
  const { t } = useTranslation('groceries');

  return (
    <Button
      variant="ghost"
      size="icon-lg"
      className="shrink-0"
      aria-label={t('share.open')}
      onClick={onClick}
    >
      <UserPlusIcon aria-hidden />
    </Button>
  );
}
