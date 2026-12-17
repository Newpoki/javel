import { useTranslation } from '@javel/shared-i18n';
import { MoonIcon } from 'lucide-react';
import { useId } from 'react';

import { useTheme } from '../hooks/use-theme.ts';
import { Label } from './label.tsx';
import { Switch } from './switch.tsx';

/** Toggles between the light and the dark theme: the switch is on when the dark theme is. */
export function ThemeSwitch() {
  const { t } = useTranslation('common');
  const { theme, setTheme } = useTheme();
  const id = useId();
  return (
    <div className="flex items-center gap-2">
      <Switch
        id={id}
        checked={theme === 'dark'}
        onCheckedChange={(checked) => {
          setTheme(checked ? 'dark' : 'light');
        }}
      />
      <Label htmlFor={id} className="flex items-center gap-2">
        <MoonIcon className="size-4" aria-hidden />
        {t('themeSwitch.label')}
      </Label>
    </div>
  );
}
