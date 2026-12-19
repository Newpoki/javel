import '@testing-library/jest-dom/vitest';
import { installComboboxStubs } from '@javel/shared-ui/testing';

installComboboxStubs();

// jsdom lacks the pointer capture APIs vaul relies on, and the IntersectionObserver.
Object.assign(Element.prototype, {
  setPointerCapture: () => undefined,
  releasePointerCapture: () => undefined,
});
vi.stubGlobal(
  'IntersectionObserver',
  class {
    observe() {}
    disconnect() {}
  },
);

// vaul reads the computed `transform` of the drawer, falling back to vendor
// prefixed names; jsdom leaves it empty where browsers answer `none`.
Object.defineProperty(CSSStyleDeclaration.prototype, 'mozTransform', {
  configurable: true,
  get: () => 'none',
});

// jsdom has no canvas to draw confetti on.
vi.mock('@javel/shared-ui/lib/confetti', () => ({ throwConfetti: vi.fn(() => vi.fn()) }));
