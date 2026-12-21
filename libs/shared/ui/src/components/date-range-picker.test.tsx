import { renderWithI18n } from '@javel/shared-i18n/testing';
import { screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

import { installComboboxStubs } from '../testing.ts';
import { DateRangePicker, type DayRange } from './date-range-picker.tsx';

beforeAll(installComboboxStubs);

function renderPicker() {
  const onChange = vi.fn<(range: DayRange) => void>();
  renderWithI18n(
    <DateRangePicker
      label="Période"
      value={{ from: '2026-12-01', to: '2026-12-31' }}
      onChange={onChange}
      presets={[
        { key: 'month', label: 'Ce mois-ci', range: { from: '2026-12-01', to: '2026-12-31' } },
        { key: 'week', label: '1 semaine', range: { from: '2026-12-14', to: '2026-12-20' } },
      ]}
    />,
    { resources: {} },
  );
  return onChange;
}

describe('DateRangePicker', () => {
  it('chooses a range from its first day to its last one', async () => {
    const onChange = renderPicker();

    await userEvent.click(screen.getByRole('button', { name: /^Période .*déc/u }));
    await userEvent.click(screen.getByRole('button', { name: /10 décembre 2026/u }));
    expect(onChange).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: /15 décembre 2026/u }));

    expect(onChange).toHaveBeenCalledExactlyOnceWith({ from: '2026-12-10', to: '2026-12-15' });
    expect(screen.queryByRole('grid')).not.toBeInTheDocument();
  });

  it('accepts the last day first', async () => {
    const onChange = renderPicker();

    await userEvent.click(screen.getByRole('button', { name: /^Période .*déc/u }));
    await userEvent.click(screen.getByRole('button', { name: /15 décembre 2026/u }));
    await userEvent.click(screen.getByRole('button', { name: /10 décembre 2026/u }));

    expect(onChange).toHaveBeenCalledExactlyOnceWith({ from: '2026-12-10', to: '2026-12-15' });
  });

  it('offers presets, telling which one is chosen', async () => {
    const onChange = renderPicker();

    expect(screen.getByRole('button', { name: 'Ce mois-ci' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await userEvent.click(screen.getByRole('button', { name: '1 semaine' }));

    expect(onChange).toHaveBeenCalledExactlyOnceWith({ from: '2026-12-14', to: '2026-12-20' });
  });
});
