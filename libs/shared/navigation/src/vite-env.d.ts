/// <reference types="vite/client" />

// oxlint-disable-next-line typescript/consistent-type-definitions -- declaration merging requires an interface.
interface ImportMetaEnv {
  /** Public URLs of the applications, set when building for production. */
  readonly VITE_HUB_URL?: string;
  readonly VITE_GROCERIES_URL?: string;
  readonly VITE_PORTFOLIO_URL?: string;
  readonly VITE_SW_CODE_URL?: string;
}
