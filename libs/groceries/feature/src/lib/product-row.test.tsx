import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

import { TAP_VIBRATION } from './haptics.ts';
import { ProductRow } from './product-row.tsx';

describe('ProductRow', () => {
  afterEach(() => {
    Reflect.deleteProperty(navigator, 'vibrate');
  });

  it('is the label of a native switch, which iPhones give haptic feedback for', async () => {
    const onToggle = vi.fn<() => void>();
    render(<ProductRow label="Milk" checked={false} onToggle={onToggle} />);

    const checkbox = screen.getByRole('checkbox', { name: 'Milk' });
    expect(checkbox).toHaveAttribute('switch');
    expect(checkbox).not.toBeChecked();

    await userEvent.click(screen.getByText('Milk'));

    expect(onToggle).toHaveBeenCalledOnce();
  });

  it('vibrates briefly where the device can', async () => {
    const vibrate = vi.fn<Navigator['vibrate']>(() => true);
    Object.defineProperty(navigator, 'vibrate', { configurable: true, value: vibrate });
    render(<ProductRow label="Milk" checked onToggle={() => undefined} />);

    await userEvent.click(screen.getByText('Milk'));

    expect(vibrate).toHaveBeenCalledExactlyOnceWith(TAP_VIBRATION);
  });
});
