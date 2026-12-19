/// <reference types="vite/client" />

// oxlint-disable-next-line typescript/consistent-type-definitions -- declaration merging requires an interface.
interface ImportMetaEnv {
  /**
   * Origins of the applications, from the root .env or the environment of the
   * build; the API reads the same variables.
   */
  readonly WEB_ORIGIN_HUB?: string;
  readonly WEB_ORIGIN_GROCERIES?: string;
  readonly WEB_ORIGIN_PORTFOLIO?: string;
  readonly WEB_ORIGIN_ACCOUNTANT?: string;
  readonly WEB_ORIGIN_TIDY?: string;
}
