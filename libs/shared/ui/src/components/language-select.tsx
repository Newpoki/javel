import { useLocale, useTranslation, type Locale } from '@javel/shared-i18n';
import { cn } from 'cn';
import { useId } from 'react';

import { Label } from './label.tsx';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './select.tsx';

/** Name of a locale written in that locale (e.g. "Français", "English"). */
function nativeName(locale: Locale): string {
  const name = new Intl.DisplayNames([locale], { type: 'language' }).of(locale) ?? locale;
  return name.charAt(0).toLocaleUpperCase(locale) + name.slice(1);
}

type LanguageSelectProps = {
  className?: string;
};

/** Labelled field to pick the language the application is displayed in. */
export function LanguageSelect({ className }: LanguageSelectProps) {
  const { t } = useTranslation('common');
  const { locale, locales, setLocale } = useLocale();
  const id = useId();

  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <Label htmlFor={id}>{t('languageSelect.label')}</Label>
      <Select
        value={locale}
        onValueChange={(value) => {
          const next = locales.find((candidate) => candidate === value);
          if (next !== undefined) {
            void setLocale(next);
          }
        }}
      >
        <SelectTrigger id={id} className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent position="popper">
          {locales.map((candidate) => (
            <SelectItem key={candidate} value={candidate} lang={candidate}>
              {nativeName(candidate)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
