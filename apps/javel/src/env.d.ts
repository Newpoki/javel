// oxlint-disable-next-line typescript/consistent-type-definitions -- augments Vite's ImportMetaEnv interface.
interface ImportMetaEnv {
  /** `'true'` to mock the API with MSW during development. */
  readonly VITE_ENABLE_MSW?: string;
}
