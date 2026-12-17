import { useCallback, useEffect, useRef } from 'react';

export type UseOnVisibleOptions = {
  /** Stops watching while false, e.g. while the next page is loading. */
  enabled?: boolean;
  /** Margin around the viewport, so that `onVisible` runs a little before the element shows. */
  rootMargin?: string;
};

/**
 * Calls `onVisible` whenever the element given to the returned ref enters the
 * viewport: put it at the end of a list to load the next page.
 */
export function useOnVisible(
  onVisible: () => void,
  { enabled = true, rootMargin = '200px' }: UseOnVisibleOptions = {},
): (element: Element | null) => void {
  const callback = useRef(onVisible);
  useEffect(() => {
    callback.current = onVisible;
  });

  return useCallback(
    (element: Element | null) => {
      if (element === null || !enabled) {
        return undefined;
      }
      const observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            callback.current();
          }
        },
        { rootMargin },
      );
      observer.observe(element);
      return () => {
        observer.disconnect();
      };
    },
    [enabled, rootMargin],
  );
}
