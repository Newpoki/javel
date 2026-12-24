import { I18nProvider } from '@javel/shared-i18n';
import { createTestI18n } from '@javel/shared-i18n/testing';
import { Sheet } from '@javel/shared-ui/components/sheet';
import { Toaster } from '@javel/shared-ui/components/sonner';
import commonFr from '@javel/shared-ui/i18n/fr.json';
import { fireEvent, render, screen } from '@testing-library/react';

import fr from '../i18n/fr.json';
import { CardSetup } from './card-setup.tsx';

/** What the page has selected when it asks the browser to copy. */
function selectedText() {
  const field = document.activeElement;
  return field instanceof HTMLInputElement
    ? field.value.slice(field.selectionStart ?? 0, field.selectionEnd ?? 0)
    : '';
}

function renderSetup() {
  render(
    <I18nProvider i18n={createTestI18n({ accountant: fr, common: commonFr })}>
      <Sheet open onOpenChange={() => undefined}>
        <CardSetup token="secret" onDone={() => undefined} />
      </Sheet>
      <Toaster />
    </I18nProvider>,
  );
}

const copyToken = () => {
  fireEvent.click(screen.getByRole('button', { name: /^Copier\s: Jeton de la carte$/u }));
};

describe('CardSetup', () => {
  it('downloads the automation to install', () => {
    renderSetup();

    const link = screen.getByRole('link', { name: 'Installer sur l’iPhone' });
    expect(link).toHaveAttribute('href', '/accountant-automation.shortcut');
    expect(link).toHaveAttribute('download', 'Accountant.shortcut');
  });
});

describe('CardSetup, without HTTPS', () => {
  // As jsdom, whose pages have no clipboard, browsers have none there.
  afterEach(() => {
    Reflect.deleteProperty(document, 'execCommand');
  });

  it('copies the values the old way', async () => {
    const copied: string[] = [];
    Object.defineProperty(document, 'execCommand', {
      configurable: true,
      value: () => {
        copied.push(selectedText());
        return true;
      },
    });
    renderSetup();
    expect(navigator.clipboard).toBeUndefined();

    copyToken();

    expect(await screen.findByText('Copié')).toBeInTheDocument();
    expect(copied).toEqual(['Bearer secret']);
  });

  it('leaves the value selected when nothing can copy it', async () => {
    Object.defineProperty(document, 'execCommand', { configurable: true, value: () => false });
    renderSetup();

    copyToken();

    expect(await screen.findByText(/La copie a échoué/u)).toBeInTheDocument();
    expect(selectedText()).toBe('Bearer secret');
  });
});
