import { useLayoutEffect, type RefObject } from 'react';

/**
 * How far the top bar is scrolled off the screen, from 0px (shown) to minus its height.
 * Set on the root element, for whatever sticks to the bar to follow it.
 */
const OFFSET_PROPERTY = '--app-header-offset';

/**
 * Makes a sticky bar scroll away with the page, then come back over it as soon as the page is
 * scrolled up, by as much as it is scrolled: the bar moves, the content never shifts. Only
 * sets {@link OFFSET_PROPERTY}; the bar applies it. While `pinned`, the bar stays in full view.
 */
export function useScrollAway(bar: RefObject<HTMLElement | null>, pinned: boolean): void {
  useLayoutEffect(() => {
    const element = bar.current;
    const root = document.documentElement;
    if (pinned || element === null) {
      return undefined;
    }

    // Safari scrolls past both ends of the page, then bounces back: neither is a scroll.
    const position = () =>
      Math.max(0, Math.min(window.scrollY, root.scrollHeight - window.innerHeight));
    let last = position();
    let offset = 0;

    const move = (next: number) => {
      if (next !== offset) {
        offset = next;
        root.style.setProperty(OFFSET_PROPERTY, `${String(next)}px`);
      }
    };
    const onScroll = () => {
      // An open drawer fixes the body, which resets the scroll position until it closes.
      if (document.body.style.position === 'fixed') {
        return;
      }
      const current = position();
      const moved = offset - (current - last);
      last = current;
      move(Math.min(0, Math.max(moved, -element.offsetHeight, -current)));
    };
    // A link reached with the keyboard must be seen.
    const onFocus = () => {
      move(0);
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    element.addEventListener('focusin', onFocus);
    return () => {
      window.removeEventListener('scroll', onScroll);
      element.removeEventListener('focusin', onFocus);
      root.style.removeProperty(OFFSET_PROPERTY);
    };
  }, [bar, pinned]);
}
