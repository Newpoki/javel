import { readPreference } from '@javel/shared-preferences';
import { clearPreferences } from '@javel/shared-preferences/testing';
import { act, render, screen } from '@testing-library/react';
import { Suspense } from 'react';
import { I18nextProvider } from 'react-i18next';

import { createI18n } from './create-i18n.ts';
import { LocaleProvider, useLocale, type UseLocaleResult } from './use-locale.ts';

function CurrentLocale() {
  const { locale } = useLocale();
  return <output>{locale}</output>;
}

afterEach(() => {
  clearPreferences();
});

describe('useLocale', () => {
  it('renders without waiting for any translations', async () => {
    const i18n = await createI18n({ namespaces: {} });

    render(
      <I18nextProvider i18n={i18n}>
        {/* oxlint-disable-next-line i18next/no-literal-string -- test-only fallback. */}
        <Suspense fallback={<p>suspended</p>}>
          <CurrentLocale />
        </Suspense>
      </I18nextProvider>,
    );

    expect(screen.getByRole('status')).toHaveTextContent('fr');
  });

  it('switches locale in place and remembers the choice for every app by default', async () => {
    const i18n = await createI18n({ namespaces: {} });
    let result: UseLocaleResult | undefined;
    function Probe() {
      result = useLocale();
      return null;
    }
    render(
      <I18nextProvider i18n={i18n}>
        <Probe />
      </I18nextProvider>,
    );

    await act(() => result?.setLocale('en'));

    expect(result?.locale).toBe('en');
    expect(readPreference('locale')).toBe('en');
  });

  it('starts in the language chosen in another app', async () => {
    document.cookie = 'javel.locale=en; Path=/';

    const i18n = await createI18n({ namespaces: {} });

    expect(i18n.language).toBe('en');
  });

  it('lets the application decide the locale and how to switch it', async () => {
    const i18n = await createI18n({ namespaces: {}, locale: 'en' });
    const change = vi.fn<(locale: 'fr' | 'en') => Promise<void>>(async () => undefined);
    let result: UseLocaleResult | undefined;
    function Probe() {
      result = useLocale();
      return null;
    }
    render(
      <I18nextProvider i18n={i18n}>
        <LocaleProvider change={change}>
          <Probe />
        </LocaleProvider>
      </I18nextProvider>,
    );
    expect(result?.locale).toBe('en');

    await act(() => result?.setLocale('fr'));

    expect(change).toHaveBeenCalledWith('fr');
    expect(result?.locale).toBe('en');
    expect(readPreference('locale')).toBeUndefined();
  });
});
