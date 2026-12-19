/** Installation of an application on the home screen of a phone. */

/** The event by which Chromium browsers let a page open their own installation dialog. */
export type InstallPromptEvent = Event & {
  prompt: () => Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

/**
 * How the application can be installed: from the browser's own dialog, or by hand, in steps
 * which depend on the browser.
 */
export type InstallMethod =
  | 'prompt'
  | 'safari-page-menu'
  | 'safari-more-menu'
  | 'safari-toolbar'
  | 'chrome-ios'
  | 'firefox-android';

let promptEvent: InstallPromptEvent | undefined;
const listeners = new Set<() => void>();

function setPromptEvent(event: InstallPromptEvent | undefined): void {
  promptEvent = event;
  for (const listener of listeners) {
    listener();
  }
}

/**
 * Keeps the browser's offer to install the application, for the page to make it later. To call
 * as the application starts: the browser makes it once, maybe before any page is loaded.
 */
export function captureInstallPrompt(app: string): void {
  window.addEventListener('beforeinstallprompt', (event) => {
    // Otherwise some browsers show their own banner.
    event.preventDefault();
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- missing from the DOM types.
    setPromptEvent(event as InstallPromptEvent);
  });
  window.addEventListener('appinstalled', () => {
    setPromptEvent(undefined);
    neverOfferInstall(app);
  });
}

export function subscribeToInstallPrompt(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Whether the browser's installation dialog can be opened now. */
export function hasInstallPrompt(): boolean {
  return promptEvent !== undefined;
}

/** Opens the browser's installation dialog; tells whether the user accepted. */
export async function openInstallPrompt(): Promise<boolean> {
  const event = promptEvent;
  if (event === undefined) {
    return false;
  }
  // An event only opens the dialog once.
  promptEvent = undefined;
  const { outcome } = await event.prompt();
  return outcome === 'accepted';
}

/** Whether the page runs as an installed application, opened from the home screen. */
export function isInstalledApp(): boolean {
  return (
    // Safari's own way to tell.
    ('standalone' in navigator && navigator.standalone === true) ||
    (typeof window.matchMedia === 'function' &&
      window.matchMedia('(display-mode: standalone)').matches)
  );
}

/**
 * How to install the application on this phone; undefined on computers and in browsers which
 * cannot, such as those inside other applications. Android browsers with an installation
 * dialog are left out until they offer it, which they do not once the application is installed.
 */
export function findInstallMethod(
  userAgent: string,
  promptAvailable: boolean,
): InstallMethod | undefined {
  if (userAgent.includes('Android')) {
    if (promptAvailable) {
      return 'prompt';
    }
    return userAgent.includes('Firefox/') ? 'firefox-android' : undefined;
  }
  if (!/iPhone|iPod/u.test(userAgent)) {
    return undefined;
  }
  if (userAgent.includes('CriOS/')) {
    return 'chrome-ios';
  }
  // Only Safari has both, and none of the names other browsers add.
  const version = /Version\/(\d+)\S* (?:Mobile\/\S+ )?Safari\//u.exec(userAgent)?.[1];
  if (version === undefined || /FxiOS|EdgiOS|OPT\/|OPiOS|DuckDuckGo|GSA\//u.test(userAgent)) {
    return undefined;
  }
  if (Number(version) >= 27) {
    return 'safari-page-menu';
  }
  return Number(version) === 26 ? 'safari-more-menu' : 'safari-toolbar';
}

/** Where the answer of the user is kept, for an application such as `groceries`. */
const storageKey = (app: string) => `javel.${app}.install`;
const NEVER = 'never';
const SNOOZE_DURATION = 14 * 24 * 60 * 60 * 1000;

/** Offers the installation again in two weeks only. */
export function snoozeInstall(app: string, now = Date.now()): void {
  localStorage.setItem(storageKey(app), String(now + SNOOZE_DURATION));
}

/** Stops offering the installation in this browser: the application is installed. */
export function neverOfferInstall(app: string): void {
  localStorage.setItem(storageKey(app), NEVER);
}

/** Whether the user neither has the application nor put its installation off lately. */
export function canOfferInstall(app: string, now = Date.now()): boolean {
  const stored = localStorage.getItem(storageKey(app));
  return !isInstalledApp() && stored !== NEVER && (stored === null || Number(stored) <= now);
}
