import { useTranslation } from '@javel/shared-i18n';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@javel/shared-ui/components/card';
import { LanguageSelect } from '@javel/shared-ui/components/language-select';
import { ThemeSwitch } from '@javel/shared-ui/components/theme-switch';

import { MobileDebugging } from './mobile-debugging.tsx';

/** Display preferences of the application: language and light/dark theme. */
export function SettingsPage() {
  const { t } = useTranslation('settings');

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">{t('title')}</h1>
      <Card>
        <CardHeader>
          <CardTitle>
            <h2>{t('display.title')}</h2>
          </CardTitle>
          <CardDescription>{t('display.description')}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          <LanguageSelect className="max-w-sm" />
          <ThemeSwitch />
        </CardContent>
      </Card>
      {import.meta.env.DEV && <MobileDebugging />}
    </div>
  );
}
