import { I18nProvider } from '@javel/shared-i18n';
import { createTestI18n } from '@javel/shared-i18n/testing';
import { TAP_VIBRATION } from '@javel/shared-ui/lib/haptics';
import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import type { ReactElement } from 'react';

import fr from '../i18n/fr.json';
import { ProductRow } from './product-row.tsx';

function renderRow(row: ReactElement) {
  render(<I18nProvider i18n={createTestI18n({ groceries: fr })}>{row}</I18nProvider>);
}

describe('ProductRow', () => {
  afterEach(() => {
    Reflect.deleteProperty(navigator, 'vibrate');
  });

  it('is the label of a native switch, which iPhones give haptic feedback for', async () => {
    const onToggle = vi.fn<() => void>();
    renderRow(<ProductRow label="Milk" checked={false} onToggle={onToggle} />);

    const checkbox = screen.getByRole('checkbox', { name: 'Milk' });
    expect(checkbox).toHaveAttribute('switch');
    expect(checkbox).not.toBeChecked();

    await userEvent.click(screen.getByText('Milk'));

    expect(onToggle).toHaveBeenCalledOnce();
  });

  it('vibrates briefly where the device can', async () => {
    const vibrate = vi.fn<Navigator['vibrate']>(() => true);
    Object.defineProperty(navigator, 'vibrate', { configurable: true, value: vibrate });
    renderRow(<ProductRow label="Milk" checked onToggle={() => undefined} />);

    await userEvent.click(screen.getByText('Milk'));

    expect(vibrate).toHaveBeenCalledExactlyOnceWith(TAP_VIBRATION);
  });

  it('only toggles from its icon when the rest of the row opens the product', async () => {
    const onToggle = vi.fn<() => void>();
    const onOpen = vi.fn<() => void>();
    renderRow(<ProductRow label="Milk" checked={false} onToggle={onToggle} onOpen={onOpen} />);

    await userEvent.click(screen.getByText('Milk'));
    expect(onOpen).toHaveBeenCalledOnce();
    expect(onToggle).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('checkbox', { name: 'Milk' }));
    expect(onToggle).toHaveBeenCalledOnce();
    expect(onOpen).toHaveBeenCalledOnce();
  });
});
