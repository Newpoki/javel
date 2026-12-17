import { render, screen } from '@testing-library/react';
import { Suspense } from 'react';
import { I18nextProvider } from 'react-i18next';

import { createI18n } from './create-i18n.ts';
import { useLocale } from './use-locale.ts';

function CurrentLocale() {
  const { locale } = useLocale();
  return <output>{locale}</output>;
}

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
});
