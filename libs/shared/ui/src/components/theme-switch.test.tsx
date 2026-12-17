import { renderWithI18n } from '@javel/shared-i18n/testing';
import { clearPreferences } from '@javel/shared-preferences/testing';
import { screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

import { applyTheme } from '../hooks/use-theme.ts';
import fr from '../i18n/fr.json';
import { ThemeSwitch } from './theme-switch.tsx';

describe('ThemeSwitch', () => {
  afterEach(() => {
    clearPreferences();
    applyTheme('light');
  });

  it('switches to the dark theme and back', async () => {
    renderWithI18n(<ThemeSwitch />, { resources: { common: fr } });
    const toggle = screen.getByRole('switch', { name: fr.themeSwitch.label });

    expect(toggle).not.toBeChecked();
    await userEvent.click(toggle);
    expect(toggle).toBeChecked();
    expect(document.documentElement).toHaveClass('dark');

    await userEvent.click(toggle);
    expect(document.documentElement).not.toHaveClass('dark');
  });

  it('shows the switch before its label, styled from its state', async () => {
    renderWithI18n(<ThemeSwitch />, { resources: { common: fr } });
    const toggle = screen.getByRole('switch', { name: fr.themeSwitch.label });
    const label = screen.getByText(fr.themeSwitch.label);

    expect(toggle.compareDocumentPosition(label) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(toggle).toHaveAttribute('data-state', 'unchecked');
    expect(toggle.className).toContain('data-[state=checked]:bg-primary');

    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute('data-state', 'checked');
  });
});
