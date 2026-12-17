import { useLocale, useTranslation, type Locale } from '@javel/shared-i18n';
import { LanguagesIcon } from 'lucide-react';

import { Button } from './button.tsx';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from './dropdown-menu.tsx';

/** Name of a locale written in that locale (e.g. "Français", "English"). */
function nativeName(locale: Locale): string {
  const name = new Intl.DisplayNames([locale], { type: 'language' }).of(locale) ?? locale;
  return name.charAt(0).toLocaleUpperCase(locale) + name.slice(1);
}

/** Lets the user pick the language the application is displayed in. */
export function LanguageSwitcher() {
  const { t } = useTranslation('common');
  const { locale, locales, setLocale } = useLocale();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={t('languageSwitcher.label')}>
          <LanguagesIcon />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuRadioGroup
          value={locale}
          onValueChange={(value) => {
            const next = locales.find((candidate) => candidate === value);
            if (next !== undefined) {
              void setLocale(next);
            }
          }}
        >
          {locales.map((candidate) => (
            <DropdownMenuRadioItem key={candidate} value={candidate} lang={candidate}>
              {nativeName(candidate)}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
