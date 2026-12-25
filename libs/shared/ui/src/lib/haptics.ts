declare module 'react' {
  // oxlint-disable-next-line typescript/consistent-type-definitions -- module augmentation requires an interface.
  interface InputHTMLAttributes<T> {
    /** Makes a checkbox a native switch in Safari, the only browser knowing the attribute. */
    switch?: T extends HTMLInputElement ? '' : never;
  }
}

/** A tick just strong enough to feel that a tap was taken into account, in milliseconds. */
export const TAP_VIBRATION = 15;

/** A firmer tick, telling that holding a finger down did something, in milliseconds. */
export const LONG_PRESS_VIBRATION = 40;

/** A short fanfare: two ticks, then a longer buzz (vibrations and pauses, in milliseconds). */
export const CELEBRATION_VIBRATION = [30, 60, 30, 60, 80];

/**
 * Vibrates the device where the Vibration API exists (Android). Elsewhere it does nothing:
 * iPhones only give haptic feedback for the label of a native switch (a checkbox with the
 * `switch` attribute), surely when a finger taps it, see {@link clickHiddenSwitch} otherwise.
 */
export function vibrate(pattern: number | number[]): void {
  if ('vibrate' in navigator) {
    navigator.vibrate(pattern);
  }
}

/**
 * Clicks the label of a hidden native switch, for iPhones to give haptic feedback when no finger
 * taps one. It depends on their version: since iOS 26.5, Safari is known to ignore clicks that
 * come from a script. Never rely on it alone.
 */
export function clickHiddenSwitch(): void {
  const label = document.createElement('label');
  label.setAttribute('aria-hidden', 'true');
  label.style.cssText = 'position:fixed;opacity:0;pointer-events:none';
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.tabIndex = -1;
  input.setAttribute('switch', '');
  label.append(input);
  document.body.append(label);
  label.click();
  label.remove();
}
