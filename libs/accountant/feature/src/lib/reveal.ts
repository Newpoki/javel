/** How long the page scrolls, in milliseconds: browsers do not let theirs be set. */
const SCROLL_DURATION = 400;
/** The longest a form may take to close, in milliseconds. */
const CLOSING_MAX = 1500;
/** What the top bar and the floating button may cover at both ends of the screen, in pixels. */
const COVERED = 96;

const easeInOut = (progress: number) =>
  progress < 0.5 ? 4 * progress ** 3 : 1 - (2 - 2 * progress) ** 3 / 2;

/** Where to scroll the page for an element to be in its middle; null when it is in full view. */
function scrollTargetOf(element: Element): number | null {
  const { top, bottom } = element.getBoundingClientRect();
  if (top >= COVERED && bottom <= window.innerHeight - COVERED) {
    return null;
  }
  const middle = window.scrollY + (top + bottom - window.innerHeight) / 2;
  const end = document.documentElement.scrollHeight - window.innerHeight;
  return Math.max(0, Math.min(middle, end));
}

/**
 * Scrolls the page quickly to an element, then calls `onRevealed`. Waits for the form that added it
 * to be closed: until then it covers the page, and a drawer puts the page back where it was. The
 * user scrolling meanwhile takes over. Returns what stops it.
 */
export function reveal(element: Element, onRevealed: () => void): () => void {
  let frame = 0;
  let interrupted = false;
  const interrupt = () => {
    interrupted = true;
  };
  const stop = () => {
    cancelAnimationFrame(frame);
    window.removeEventListener('wheel', interrupt);
    window.removeEventListener('touchstart', interrupt);
  };
  const finish = () => {
    stop();
    onRevealed();
  };

  const scroll = () => {
    const from = window.scrollY;
    const to = scrollTargetOf(element);
    if (to === null || to === from) {
      finish();
      return;
    }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      window.scrollTo({ top: to, behavior: 'instant' });
      finish();
      return;
    }
    window.addEventListener('wheel', interrupt, { passive: true });
    window.addEventListener('touchstart', interrupt, { passive: true });
    const start = performance.now();
    const step = () => {
      if (interrupted) {
        finish();
        return;
      }
      const progress = Math.min(1, (performance.now() - start) / SCROLL_DURATION);
      window.scrollTo({ top: from + (to - from) * easeInOut(progress), behavior: 'instant' });
      if (progress === 1) {
        finish();
      } else {
        frame = requestAnimationFrame(step);
      }
    };
    step();
  };

  const asked = performance.now();
  const wait = () => {
    const isCovered = document.querySelector('[role="dialog"]') !== null;
    if (isCovered && performance.now() - asked < CLOSING_MAX) {
      frame = requestAnimationFrame(wait);
    } else {
      scroll();
    }
  };
  frame = requestAnimationFrame(wait);
  return stop;
}
