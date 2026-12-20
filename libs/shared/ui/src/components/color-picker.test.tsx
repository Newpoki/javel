import { fireEvent, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { useState } from 'react';

import { ColorPicker } from './color-picker.tsx';

function Picker({ onChange }: { onChange: (color: string) => void }) {
  const [color, setColor] = useState('#3b82f6');
  return (
    <ColorPicker
      codeLabel="Code"
      value={color}
      onChange={(next) => {
        setColor(next);
        onChange(next);
      }}
    />
  );
}

describe('ColorPicker', () => {
  it('reads the code typed, short or not', async () => {
    const onChange = vi.fn();
    render(<Picker onChange={onChange} />);
    const code = screen.getByRole('textbox', { name: 'Code' });
    expect(code).toHaveValue('#3b82f6');

    await userEvent.clear(code);
    await userEvent.type(code, '#1E3A8A');
    expect(onChange).toHaveBeenLastCalledWith('#1e3a8a');

    await userEvent.clear(code);
    await userEvent.type(code, '#ABC');
    await userEvent.tab();
    expect(onChange).toHaveBeenLastCalledWith('#aabbcc');
  });

  it('changes with the keyboard from its sliders', () => {
    const onChange = vi.fn();
    render(<Picker onChange={onChange} />);

    // The library reads the code of keys, which user-event leaves out.
    fireEvent.keyDown(screen.getByRole('slider', { name: 'Hue' }), { keyCode: 39, which: 39 });

    expect(onChange).toHaveBeenLastCalledWith(expect.stringMatching(/^#[\da-f]{6}$/u));
  });
});
