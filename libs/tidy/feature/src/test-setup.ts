import '@testing-library/jest-dom/vitest';
import { MockEventSource } from '@javel/shared-data/mocks';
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

// jsdom cannot receive server-sent events.
vi.stubGlobal('EventSource', MockEventSource);

// jsdom has no canvas to draw confetti on.
vi.mock('@javel/shared-ui/lib/confetti', () => ({ throwConfetti: vi.fn(() => vi.fn()) }));

// Nor can it decode images, or give them an address.
vi.mock('@javel/shared-ui/lib/shrink-image', () => ({
  shrinkImage: vi.fn(async () => new Blob(['small'], { type: 'image/jpeg' })),
}));
Object.assign(URL, { createObjectURL: () => 'blob:chosen', revokeObjectURL: () => undefined });
