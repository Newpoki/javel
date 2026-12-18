import '@testing-library/jest-dom/vitest';

// Missing from jsdom; Radix measures switches and selects with it.
vi.stubGlobal(
  'ResizeObserver',
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);
