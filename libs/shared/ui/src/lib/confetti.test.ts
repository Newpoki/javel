import { create as createConfetti } from 'canvas-confetti';

import { throwConfetti } from './confetti.ts';

// jsdom has no canvas to draw confetti on.
vi.mock('canvas-confetti', () => ({
  create: vi.fn(() => Object.assign(vi.fn(), { reset: vi.fn() })),
}));

describe('throwConfetti', () => {
  it('throws confetti until cleared, unless animations are to be reduced', () => {
    const clear = throwConfetti(document.body);

    expect(createConfetti).toHaveBeenCalledExactlyOnceWith(
      undefined,
      expect.objectContaining({ disableForReducedMotion: true }),
    );
    const fire: unknown = vi.mocked(createConfetti).mock.results[0]?.value;
    expect(fire).toHaveBeenCalled();

    clear();
    expect(fire).toHaveProperty('reset.mock.calls.length', 1);
  });
});
