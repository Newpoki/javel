/** Stands in, in tests, for what comboboxes and selects need and jsdom lacks. */
export function installComboboxStubs(): void {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  Element.prototype.scrollIntoView = () => undefined;
  Element.prototype.hasPointerCapture = () => false;
}
