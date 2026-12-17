import { render, screen } from '@testing-library/react';

import { Progress } from './progress.tsx';

describe('Progress', () => {
  it('fills its bar up to the value', () => {
    render(<Progress aria-label="Done" value={25} />);

    const bar = screen.getByRole('progressbar', { name: 'Done' });
    expect(bar).toHaveAttribute('aria-valuenow', '25');
    expect(bar.querySelector('[data-slot="progress-indicator"]')).toHaveStyle({
      transform: 'translateX(-75%)',
    });
  });
});
