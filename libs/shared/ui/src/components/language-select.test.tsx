import { renderWithI18n } from '@javel/shared-i18n/testing';
import { screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

import en from '../i18n/en.json';
import fr from '../i18n/fr.json';
import { LanguageSelect } from './language-select.tsx';

describe('LanguageSelect', () => {
  it('lists every supported language by its native name', async () => {
    renderWithI18n(<LanguageSelect />, { resources: { common: fr } });
    const select = screen.getByRole('combobox', { name: fr.languageSelect.label });

    expect(select).toHaveTextContent('Français');

    await userEvent.click(select);

    expect(screen.getByRole('option', { name: 'Français' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(screen.getByRole('option', { name: 'English' })).toBeInTheDocument();
  });

  it('switches the application language', async () => {
    const { i18n } = renderWithI18n(<LanguageSelect />, { resources: { common: fr } });
    i18n.addResourceBundle('en', 'common', en);

    await userEvent.click(screen.getByRole('combobox', { name: fr.languageSelect.label }));
    await userEvent.click(screen.getByRole('option', { name: 'English' }));

    expect(i18n.resolvedLanguage).toBe('en');
    expect(screen.getByRole('combobox', { name: en.languageSelect.label })).toHaveTextContent(
      'English',
    );
  });
});
