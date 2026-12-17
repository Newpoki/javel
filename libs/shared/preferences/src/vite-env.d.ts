/// <reference types="vite/client" />

// oxlint-disable-next-line typescript/consistent-type-definitions -- declaration merging requires an interface.
interface ImportMetaEnv {
  /** Origin of the hub, whose domain the other apps are subdomains of; see `.env.example`. */
  readonly WEB_ORIGIN_HUB?: string;
}
