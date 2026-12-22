/**
 * Keeps the bar of a list's page right below the top bar of the application (`h-14`), across
 * the screen, however far the page is scrolled. On phones it follows the top bar, which
 * scrolls away: alone, it stays at the very top.
 */
export const PINNED_BAR_CLASS =
  'fixed inset-x-0 top-14 z-40 rounded-none max-md:translate-y-[var(--app-header-offset,0px)]';
