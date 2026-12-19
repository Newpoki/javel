import { create as createConfetti } from 'canvas-confetti';

/**
 * Throws confetti out of an element, over the whole page, unless animations are to be reduced.
 * It lasts even if the element leaves the page; the function returned clears it.
 */
export function throwConfetti(source: Element): () => void {
  const { left, top, width, height } = source.getBoundingClientRect();
  const origin = {
    x: (left + width / 2) / window.innerWidth,
    y: (top + height / 2) / window.innerHeight,
  };
  const fire = createConfetti(undefined, {
    resize: true,
    useWorker: false,
    disableForReducedMotion: true,
  });
  // A dense burst upwards, then a lighter and wider one.
  void fire({ origin, particleCount: 70, spread: 70, startVelocity: 38, scalar: 0.9 });
  void fire({ origin, particleCount: 40, spread: 130, startVelocity: 26, scalar: 0.7 });
  return () => {
    fire.reset();
  };
}
