import type { AnyRouter, ParsedLocation } from '@tanstack/react-router';

/** Types of the view transitions, which `globals.css` of shared-ui animates. */
export type PageTransition = 'page-forward' | 'page-back';

type Place = { pathname: string; index: number };

/** Whether `path` is under `parent`, e.g. `/accounts/1` under `/accounts`. */
const isUnder = (path: string, parent: string) =>
  path.startsWith(parent.endsWith('/') ? parent : `${parent}/`);

/**
 * Which way to slide from a page to another. Going up is going back, even through a link of the
 * page; between pages that are not under one another, the history tells.
 */
export function pageTransition(from: Place, to: Place): PageTransition {
  if (isUnder(from.pathname, to.pathname)) {
    return 'page-back';
  }
  if (isUnder(to.pathname, from.pathname)) {
    return 'page-forward';
  }
  return to.index < from.index ? 'page-back' : 'page-forward';
}

const placeOf = ({ pathname, state }: ParsedLocation): Place => ({
  pathname,
  index: state.__TSR_index,
});

const matches = (query: string) =>
  typeof window.matchMedia === 'function' && window.matchMedia(query).matches;

/**
 * Slides pages over one another on phones and tablets, as native applications do. Nothing
 * moves with a mouse, on devices asking for less motion, nor in browsers that cannot tell
 * transitions apart: they would fade on every change of the address.
 */
export function enablePageTransitions(router: AnyRouter): void {
  if (
    typeof window === 'undefined' ||
    !('startViewTransition' in document) ||
    !CSS.supports('selector(:active-view-transition-type(a))')
  ) {
    return;
  }

  // Safari already slides the page when swiping from the edge of the screen.
  let alreadyAnimated = false;
  window.addEventListener('popstate', (event) => {
    alreadyAnimated = event.hasUAVisualTransition;
  });

  router.update({
    ...router.options,
    defaultViewTransition: {
      types: ({ fromLocation, toLocation, pathChanged }) => {
        const skip = alreadyAnimated;
        alreadyAnimated = false;
        if (
          skip ||
          fromLocation === undefined ||
          !pathChanged ||
          // The skeleton of a slow page has already replaced the previous page.
          router.state.matches.some(({ status }) => status === 'pending') ||
          !matches('(hover: none) and (pointer: coarse)') ||
          matches('(prefers-reduced-motion: reduce)')
        ) {
          return false;
        }
        return [pageTransition(placeOf(fromLocation), placeOf(toLocation))];
      },
    },
  });
}
