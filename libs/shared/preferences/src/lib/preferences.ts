/**
 * Preferences shared by every app (language, theme), kept in cookies of the
 * domain the apps share, so that a choice made in one app applies to all.
 */
export const PREFERENCE_COOKIES = {
  locale: 'javel.locale',
  theme: 'javel.theme',
} as const;

export type Preference = keyof typeof PREFERENCE_COOKIES;

const ONE_YEAR_IN_SECONDS = 60 * 60 * 24 * 365;

/**
 * Domain the cookies are shared on: the hub's host (e.g. `jasonsavelli.fr`),
 * whose subdomains are the other apps, when the page is served from it or
 * from one of its subdomains. None on `localhost`, where cookies are already
 * shared whatever the port.
 */
export function sharedCookieDomain(
  hubOrigin: string | undefined,
  hostname: string,
): string | undefined {
  if (hubOrigin === undefined || hubOrigin === '') {
    return undefined;
  }
  const hubHost = new URL(hubOrigin).hostname;
  const isDomainName = hubHost.includes('.') && !/^[\d.]+$/u.test(hubHost);
  return isDomainName && (hostname === hubHost || hostname.endsWith(`.${hubHost}`))
    ? hubHost
    : undefined;
}

/** Value of a cookie in a `Cookie` header or in `document.cookie`. */
export function readCookie(cookies: string, name: string): string | undefined {
  for (const cookie of cookies.split(';')) {
    const separator = cookie.indexOf('=');
    if (separator !== -1 && cookie.slice(0, separator).trim() === name) {
      return decodeURIComponent(cookie.slice(separator + 1).trim());
    }
  }
  return undefined;
}

/** Stores a preference for every app. */
export function writePreference(preference: Preference, value: string): void {
  const domain = sharedCookieDomain(import.meta.env.WEB_ORIGIN_HUB, location.hostname);
  const attributes = [
    'Path=/',
    `Max-Age=${String(ONE_YEAR_IN_SECONDS)}`,
    'SameSite=Lax',
    ...(domain === undefined ? [] : [`Domain=${domain}`]),
    ...(location.protocol === 'https:' ? ['Secure'] : []),
  ];
  document.cookie = `${PREFERENCE_COOKIES[preference]}=${encodeURIComponent(value)}; ${attributes.join('; ')}`;
}

/** A preference chosen in any app, or `undefined` when none was (and on the server). */
export function readPreference(preference: Preference): string | undefined {
  if (typeof document === 'undefined') {
    return undefined;
  }
  const name = PREFERENCE_COOKIES[preference];
  const value = readCookie(document.cookie, name);
  if (value !== undefined) {
    return value;
  }
  // Before preferences were shared, each app kept them in its own local storage.
  const legacy = localStorage.getItem(name);
  if (legacy === null) {
    return undefined;
  }
  writePreference(preference, legacy);
  localStorage.removeItem(name);
  return legacy;
}
