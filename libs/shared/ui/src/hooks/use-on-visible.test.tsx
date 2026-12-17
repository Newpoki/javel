import { render } from '@testing-library/react';

import { useOnVisible, type UseOnVisibleOptions } from './use-on-visible.ts';

type Observed = { callback: IntersectionObserverCallback; disconnected: boolean };
let observers: Observed[] = [];

beforeEach(() => {
  observers = [];
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      readonly #observed: Observed;
      constructor(callback: IntersectionObserverCallback) {
        this.#observed = { callback, disconnected: false };
        observers.push(this.#observed);
      }
      observe() {
        return undefined;
      }
      disconnect() {
        this.#observed.disconnected = true;
      }
    },
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
});

function intersect(isIntersecting: boolean) {
  for (const { callback, disconnected } of observers) {
    if (!disconnected) {
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- only these fields are read.
      callback([{ isIntersecting } as IntersectionObserverEntry], {} as IntersectionObserver);
    }
  }
}

function Sentinel({ onVisible, ...options }: UseOnVisibleOptions & { onVisible: () => void }) {
  return <div ref={useOnVisible(onVisible, options)} />;
}

describe('useOnVisible', () => {
  it('calls back when the element becomes visible', () => {
    const onVisible = vi.fn();
    render(<Sentinel onVisible={onVisible} />);

    intersect(false);
    expect(onVisible).not.toHaveBeenCalled();
    intersect(true);
    expect(onVisible).toHaveBeenCalledOnce();
  });

  it('stops watching while disabled', () => {
    const onVisible = vi.fn();
    const { rerender } = render(<Sentinel onVisible={onVisible} />);

    rerender(<Sentinel onVisible={onVisible} enabled={false} />);
    intersect(true);

    expect(onVisible).not.toHaveBeenCalled();
  });
});
