import { Link } from '@javel/javel-router';
import { useTranslation } from '@javel/shared-i18n';
import { LanguageSwitcher } from '@javel/shared-ui/components/language-switcher';
import type { ReactNode } from 'react';

export type AppHeaderProps = {
  /** Extra content shown between the application name and the language switcher. */
  children?: ReactNode;
};

export function AppHeader({ children }: AppHeaderProps) {
  const { t } = useTranslation('javel');

  return (
    <header className="flex items-center gap-4 border-b px-6 py-3">
      <Link to="/" className="text-lg font-semibold">
        {t('appName')}
      </Link>
      <div className="flex flex-1 items-center gap-2">{children}</div>
      <LanguageSwitcher />
    </header>
  );
}
