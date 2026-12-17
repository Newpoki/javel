import '@testing-library/jest-dom/vitest';

// jsdom lacks the pointer capture and scrolling APIs Radix Select relies on.
Object.assign(Element.prototype, {
  hasPointerCapture: () => false,
  releasePointerCapture: () => undefined,
  scrollIntoView: () => undefined,
});
