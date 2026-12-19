import { renderWithI18n } from '@javel/shared-i18n/testing';
import { screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

import fr from '../i18n/fr.json';
import { Calendar } from './calendar.tsx';

describe('Calendar', () => {
  it('picks a day, the months and years being lists in French', async () => {
    const onSelect = vi.fn<(day: Date | undefined) => void>();
    renderWithI18n(
      <Calendar
        mode="single"
        captionLayout="dropdown"
        defaultMonth={new Date(2026, 11, 1)}
        startMonth={new Date(2020, 0, 1)}
        endMonth={new Date(2026, 11, 1)}
        disabled={{ after: new Date(2026, 11, 19) }}
        onSelect={onSelect}
      />,
      { resources: { common: fr } },
    );

    expect(screen.getByRole('option', { name: 'décembre' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: '2020' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /20 décembre 2026/u })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: /17 décembre 2026/u }));

    expect(onSelect.mock.calls[0]?.[0]).toEqual(new Date(2026, 11, 17));
  });
});
