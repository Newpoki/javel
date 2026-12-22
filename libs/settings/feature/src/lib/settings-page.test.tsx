import { renderWithI18n } from '@javel/shared-i18n/testing';
import { clearPreferences } from '@javel/shared-preferences/testing';
import { applyTheme } from '@javel/shared-ui/hooks/use-theme';
import commonFr from '@javel/shared-ui/i18n/fr.json';
import { screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

import en from '../i18n/en.json';
import fr from '../i18n/fr.json';
import { SettingsPage } from './settings-page.tsx';

describe('SettingsPage', () => {
  beforeEach(() => {
    // As in production, without the section for developers.
    vi.stubEnv('DEV', false);
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    clearPreferences();
    applyTheme('light');
  });

  it('shows the language and theme settings', () => {
    renderWithI18n(<SettingsPage />, { resources: { settings: fr, common: commonFr } });

    expect(screen.getByRole('heading', { level: 1, name: fr.title })).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: commonFr.languageSelect.label })).toHaveTextContent(
      'Français',
    );
    expect(screen.getByRole('switch', { name: commonFr.themeSwitch.label })).not.toBeChecked();
  });

  it('shows its title in English', () => {
    renderWithI18n(<SettingsPage />, { resources: { settings: en }, locale: 'en' });

    expect(screen.getByRole('heading', { level: 1, name: en.title })).toBeInTheDocument();
  });

  it('switches to the dark theme', async () => {
    renderWithI18n(<SettingsPage />, { resources: { settings: fr, common: commonFr } });

    await userEvent.click(screen.getByRole('switch', { name: commonFr.themeSwitch.label }));

    expect(document.documentElement).toHaveClass('dark');
  });
});
