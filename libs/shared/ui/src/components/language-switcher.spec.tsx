import { renderWithI18n } from '@javel/shared-i18n/testing';
import { screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import en from '../i18n/en.json';
import fr from '../i18n/fr.json';
import { LanguageSwitcher } from './language-switcher.tsx';

describe('LanguageSwitcher', () => {
  it('lists every supported language by its native name', async () => {
    renderWithI18n(<LanguageSwitcher />, { resources: { common: fr } });

    await userEvent.click(screen.getByRole('button', { name: fr.languageSwitcher.label }));

    expect(screen.getByRole('menuitemradio', { name: 'Français' })).toBeChecked();
    expect(screen.getByRole('menuitemradio', { name: 'English' })).not.toBeChecked();
  });

  it('switches the application language', async () => {
    const { i18n } = renderWithI18n(<LanguageSwitcher />, { resources: { common: fr } });
    i18n.addResourceBundle('en', 'common', en);

    await userEvent.click(screen.getByRole('button', { name: fr.languageSwitcher.label }));
    await userEvent.click(screen.getByRole('menuitemradio', { name: 'English' }));

    expect(i18n.resolvedLanguage).toBe('en');
    expect(screen.getByRole('button', { name: en.languageSwitcher.label })).toBeInTheDocument();
  });
});
