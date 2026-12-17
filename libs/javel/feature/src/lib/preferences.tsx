import { LanguageSwitcher } from '@javel/shared-ui/components/language-switcher';
import { ThemeSwitch } from '@javel/shared-ui/components/theme-switch';

/** Display preferences: language and light/dark theme. */
export function Preferences() {
  return (
    <div className="flex items-center justify-between gap-4">
      <ThemeSwitch />
      <LanguageSwitcher />
    </div>
  );
}
