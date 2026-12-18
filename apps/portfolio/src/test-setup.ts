import '@testing-library/jest-dom/vitest';

// jsdom does not implement scrolling, which the router restores on navigation.
if (typeof window !== 'undefined') {
  window.scrollTo = () => undefined;
}

// Missing from jsdom; Radix measures switches and selects with it.
vi.stubGlobal(
  'ResizeObserver',
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);
