import type { Session } from '@javel/auth-data';

import type { AppId } from './apps.ts';

/** A link of the main navigation, already translated by the application. */
export type NavItem = {
  to: string;
  label: string;
};

/** How an application shows the shared navigation. */
export type NavigationConfig = {
  /** The application, whose name shows at the top left. */
  app: AppId;
  /**
   * Links of the main navigation; a hook, so the application can translate
   * them and depend on the session (e.g. an admin link).
   */
  useItems?: (session: Session) => readonly NavItem[];
  /** Offers visitors to sign in; public applications may not want to. */
  showSignIn?: boolean;
  /** Links to the hub listing every application. */
  showAllApps?: boolean;
  /** Where to go once signed out: the login page by default. */
  signOutTo?: string;
  /**
   * Turns the paths the navigation links to (home, login, settings, sign-out)
   * into the application's, e.g. to keep the language of localized URLs; a hook.
   */
  useLocalizePath?: () => (path: string) => string;
};

export const noItems = (): readonly NavItem[] => [];

const samePath = (path: string): string => path;

export const useSamePath = (): ((path: string) => string) => samePath;
