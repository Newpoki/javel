import { useCallback, useEffect, useRef, useState } from 'react';

/** How long a product stays in its part of the list once checked or unchecked, in milliseconds. */
export const SETTLE_DELAY = 450;

export type SettlingProducts = {
  /** Keeps a product in the part of the list it is in: `checked` is its state before the tap. */
  hold: (productId: string, checked: boolean) => void;
  /** Whether a product goes with the checked ones, given its actual state. */
  isPlacedAsChecked: (product: { id: string; checked: boolean }) => boolean;
};

/**
 * Delays the move of the products just checked or unchecked to the other part of the list, so
 * that the user sees which one they tapped. Each product has its own delay, started again by
 * another tap: a product checked then unchecked meanwhile never moves.
 */
export function useSettlingProducts(): SettlingProducts {
  /** Where the products just tapped stay for now: whether it is with the checked ones. */
  const [held, setHeld] = useState<ReadonlyMap<string, boolean>>(() => new Map());
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  useEffect(() => {
    const pending = timers.current;
    return () => {
      for (const timer of pending.values()) {
        clearTimeout(timer);
      }
      pending.clear();
    };
  }, []);

  const hold = useCallback((productId: string, checked: boolean) => {
    setHeld((current) =>
      current.has(productId) ? current : new Map(current).set(productId, checked),
    );
    clearTimeout(timers.current.get(productId));
    timers.current.set(
      productId,
      setTimeout(() => {
        timers.current.delete(productId);
        setHeld((current) => {
          const next = new Map(current);
          next.delete(productId);
          return next;
        });
      }, SETTLE_DELAY),
    );
  }, []);

  return {
    hold,
    isPlacedAsChecked: (product) => held.get(product.id) ?? product.checked,
  };
}
