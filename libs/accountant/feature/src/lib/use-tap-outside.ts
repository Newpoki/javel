import { useEffect, useEffectEvent } from 'react';

/** How far a finger may slip between touching the screen and leaving it, in pixels. */
const TAP_TOLERANCE = 10;

export type TapOutsideOptions = {
  enabled: boolean;
  /** Selects the elements whose taps do not count. */
  inside: string;
  onTap: () => void;
};

/**
 * Calls `onTap` when the user taps the page out of some elements. Both ends of the tap count: what
 * is dragged from them and dropped elsewhere is no tap. It does not listen to clicks, which iPhones
 * only send for what looks clickable.
 */
export function useTapOutside({ enabled, inside, onTap }: TapOutsideOptions): void {
  const tap = useEffectEvent(onTap);

  useEffect(() => {
    if (!enabled) {
      return undefined;
    }
    let start: { x: number; y: number } | undefined;
    const isOutside = ({ target }: Event) =>
      target instanceof Element && target.closest(inside) === null;
    const press = (event: PointerEvent) => {
      start =
        event.isPrimary && event.button === 0 && isOutside(event)
          ? { x: event.clientX, y: event.clientY }
          : undefined;
    };
    const release = (event: PointerEvent) => {
      if (
        start !== undefined &&
        isOutside(event) &&
        Math.hypot(event.clientX - start.x, event.clientY - start.y) <= TAP_TOLERANCE
      ) {
        tap();
      }
      start = undefined;
    };
    // The finger scrolls the page.
    const forget = () => {
      start = undefined;
    };
    document.addEventListener('pointerdown', press);
    document.addEventListener('pointerup', release);
    document.addEventListener('pointercancel', forget);
    return () => {
      document.removeEventListener('pointerdown', press);
      document.removeEventListener('pointerup', release);
      document.removeEventListener('pointercancel', forget);
    };
  }, [enabled, inside]);
}
