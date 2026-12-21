/**
 * At most 90% of the screen, or of what a phone's keyboard leaves of it: the top still shows the
 * page behind. Their content scrolls within.
 */
const MAX_HEIGHT =
  'data-[vaul-drawer-direction=bottom]:max-h-[min(90dvh,calc(var(--visible-height,100dvh)*0.9))]';

/**
 * Height of the drawers covering most of a phone's screen (`drawerClassName` of a responsive
 * dialog): the top 10% still shows the page behind.
 */
export const TALL_DRAWER_CLASS = `h-[90dvh] data-[vaul-drawer-direction=bottom]:mt-0 ${MAX_HEIGHT}`;

/** Drawers as high as their content, up to the height of those above. */
export const FITTED_DRAWER_CLASS = `data-[vaul-drawer-direction=bottom]:mt-0 ${MAX_HEIGHT}`;
