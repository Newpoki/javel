/** A tick just strong enough to feel that a tap was taken into account, in milliseconds. */
export const TAP_VIBRATION = 15;

/** A short fanfare: two ticks, then a longer buzz (vibrations and pauses, in milliseconds). */
export const CELEBRATION_VIBRATION = [30, 60, 30, 60, 80];

/**
 * Vibrates the device where the Vibration API exists (Android). Elsewhere it does nothing:
 * iPhones only give haptic feedback through native switches, see `ProductRow`.
 */
export function vibrate(pattern: number | number[]): void {
  if ('vibrate' in navigator) {
    navigator.vibrate(pattern);
  }
}
