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

/** Gives charts a size in tests: jsdom lays nothing out, and Recharts draws nothing in no space. */
export function installChartStubs(): void {
  installComboboxStubs();
  const sizes = { clientWidth: 640, offsetWidth: 640, clientHeight: 320, offsetHeight: 320 };
  for (const [property, size] of Object.entries(sizes)) {
    Object.defineProperty(HTMLElement.prototype, property, {
      configurable: true,
      get(this: HTMLElement) {
        return this.classList.contains('recharts-responsive-container') ? size : 0;
      },
    });
  }
}
