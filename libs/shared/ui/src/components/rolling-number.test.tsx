import { render } from '@testing-library/react';

import { RollingNumber } from './rolling-number.tsx';

const reels = (container: HTMLElement) => [
  ...container.querySelectorAll<HTMLElement>('[data-reel]'),
];

describe('RollingNumber', () => {
  it('reads as the number alone', () => {
    const { container } = render(<RollingNumber value="-1 234,50 €" />);

    expect(container.textContent).toBe('-1 234,50 €');
  });

  it('rolls every digit from 0 to its own', () => {
    const { container } = render(<RollingNumber value="70,3" />);

    const rows = reels(container).map(({ dataset }) => dataset['reel']?.split('\n') ?? []);
    expect(rows.map((digits) => digits[0])).toEqual(['7', '0', '3']);
    expect(rows.map((digits) => digits.at(-1))).toEqual(['0', '0', '0']);
    expect(rows.every((digits) => digits.length > 20)).toBe(true);
  });

  it('stops from left to right, in less than two seconds', () => {
    const { container } = render(<RollingNumber value="1 234 567,89 €" />);

    const stops = reels(container).map(({ style }) => Number.parseFloat(style.animationDuration));
    expect(stops).toEqual(stops.toSorted((a, b) => a - b));
    expect(new Set(stops).size).toBe(9);
    expect(stops.at(-1)).toBeLessThan(2000);
  });

  it('does not roll again when the number changes', () => {
    const { container, rerender } = render(<RollingNumber value="99 €" />);
    const before = reels(container);

    rerender(<RollingNumber value="105 €" />);

    expect(container.textContent).toBe('105 €');
    expect(reels(container).slice(1)).toEqual(before);
  });
});
