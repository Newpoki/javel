import { render, screen } from '@testing-library/react';

import { FloatingActionButton } from './floating-action-button.tsx';

describe('FloatingActionButton', () => {
  it('floats a labelled button', () => {
    render(<FloatingActionButton aria-label="Add">+</FloatingActionButton>);

    expect(screen.getByRole('button', { name: 'Add' })).toHaveClass('fixed', 'rounded-full');
  });

  it('can be a link', () => {
    render(
      <FloatingActionButton asChild>
        <a href="/new">New</a>
      </FloatingActionButton>,
    );

    expect(screen.getByRole('link', { name: 'New' })).toHaveClass('fixed');
  });
});
