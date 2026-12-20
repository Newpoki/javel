import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { installComboboxStubs } from '../testing.ts';
import { Slider } from './slider.tsx';

describe('Slider', () => {
  it('names its thumb and its value, and moves with the keyboard', async () => {
    installComboboxStubs();
    const onValueChange = vi.fn<(value: number[]) => void>();
    render(
      <Slider
        aria-label="Size"
        aria-valuetext="Medium"
        max={2}
        value={[1]}
        onValueChange={onValueChange}
      />,
    );

    const thumb = screen.getByRole('slider', { name: 'Size' });
    expect(thumb).toHaveAttribute('aria-valuenow', '1');
    expect(thumb).toHaveAttribute('aria-valuetext', 'Medium');
    thumb.focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(onValueChange).toHaveBeenCalledWith([2]);
  });
});
