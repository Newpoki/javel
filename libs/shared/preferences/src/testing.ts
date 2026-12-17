import { PREFERENCE_COOKIES } from './lib/preferences.ts';

/** Forgets every preference, so that tests do not depend on each other. */
export function clearPreferences(): void {
  for (const name of Object.values(PREFERENCE_COOKIES)) {
    document.cookie = `${name}=; Path=/; Max-Age=0`;
  }
  localStorage.clear();
}
