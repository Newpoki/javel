import { PREFERENCE_COOKIES, readPreference, writePreference } from '@javel/shared-preferences';
import { useCallback, useSyncExternalStore } from 'react';

export type Theme = 'light' | 'dark';

const DARK_QUERY = '(prefers-color-scheme: dark)';

const listeners = new Set<() => void>();

function systemTheme(): Theme {
  // jsdom and old browsers do not implement matchMedia.
  return typeof window.matchMedia === 'function' && window.matchMedia(DARK_QUERY).matches
    ? 'dark'
    : 'light';
}

/** Theme chosen by the user in any app, or the system one when they never chose. */
export function readTheme(): Theme {
  const stored = readPreference('theme');
  return stored === 'light' || stored === 'dark' ? stored : systemTheme();
}

/** Applies a theme to the document (the `dark` class drives the shadcn tokens). */
export function applyTheme(theme: Theme): void {
  const root = document.documentElement;
  root.classList.toggle('dark', theme === 'dark');
  root.style.colorScheme = theme;
}

/**
 * Inline `<head>` script of server-rendered pages: applies the stored theme
 * (as {@link applyTheme} does) before the first paint, so the page never
 * flashes the other theme while the JavaScript loads.
 */
export const APPLY_THEME_SCRIPT = `(function(){try{var m=document.cookie.match(/(?:^|; )${PREFERENCE_COOKIES.theme.replace('.', '\\.')}=([^;]*)/);var t=m?decodeURIComponent(m[1]):localStorage.getItem('${PREFERENCE_COOKIES.theme}');if(t!=='light'&&t!=='dark'){t=window.matchMedia&&window.matchMedia('${DARK_QUERY}').matches?'dark':'light'}var r=document.documentElement;r.classList.toggle('dark',t==='dark');r.style.colorScheme=t}catch(e){}})();`;

/** The server knows no stored theme: pages render light, then the script above applies the right one. */
const serverTheme = (): Theme => 'light';

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Current theme and a setter that applies and remembers the user's choice. */
export function useTheme(): { theme: Theme; setTheme: (theme: Theme) => void } {
  const theme = useSyncExternalStore(subscribe, readTheme, serverTheme);

  const setTheme = useCallback((next: Theme) => {
    writePreference('theme', next);
    applyTheme(next);
    for (const listener of listeners) {
      listener();
    }
  }, []);

  return { theme, setTheme };
}
