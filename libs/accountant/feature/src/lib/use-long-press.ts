import { useEffect, useRef, type MouseEvent, type PointerEvent } from 'react';

/** How long to hold, in milliseconds: as on an iPhone. */
const LONG_PRESS_DELAY = 500;
/** How far a finger may slip meanwhile, in pixels: further, it is scrolling. */
const LONG_PRESS_TOLERANCE = 10;

type Press = { timer: number; x: number; y: number; latest: globalThis.PointerEvent };

/**
 * Handlers calling `onLongPress` once a finger or the mouse has held an element for half a second,
 * with the latest event of the pointer, which is still down.
 */
export function useLongPress(onLongPress: (event: globalThis.PointerEvent) => void) {
  const press = useRef<Press>(undefined);
  const cancel = () => {
    window.clearTimeout(press.current?.timer);
    press.current = undefined;
  };
  useEffect(() => cancel, []);

  return {
    onPointerDown: ({ nativeEvent }: PointerEvent) => {
      cancel();
      // On a Mac, Control and a click open the menu of the link.
      if (!nativeEvent.isPrimary || nativeEvent.button !== 0 || nativeEvent.ctrlKey) {
        return;
      }
      const timer = window.setTimeout(() => {
        const latest = press.current?.latest;
        press.current = undefined;
        if (latest !== undefined) {
          onLongPress(latest);
        }
      }, LONG_PRESS_DELAY);
      press.current = {
        timer,
        x: nativeEvent.clientX,
        y: nativeEvent.clientY,
        latest: nativeEvent,
      };
    },
    onPointerMove: ({ nativeEvent }: PointerEvent) => {
      if (press.current === undefined) {
        return;
      }
      const { x, y } = press.current;
      if (Math.hypot(nativeEvent.clientX - x, nativeEvent.clientY - y) > LONG_PRESS_TOLERANCE) {
        cancel();
      } else {
        press.current.latest = nativeEvent;
      }
    },
    onPointerUp: cancel,
    onPointerCancel: cancel,
    onPointerLeave: cancel,
    // Android opens the menu of a link held, which would end the press.
    onContextMenu: (event: MouseEvent) => {
      if (press.current !== undefined) {
        event.preventDefault();
      }
    },
  };
}
