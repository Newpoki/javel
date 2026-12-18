import '@testing-library/jest-dom/vitest';
import { MockEventSource } from '@javel/groceries-data/mocks';
import { MotionGlobalConfig } from 'motion/react';

import { installIntersectionObserver } from './testing.tsx';

// jsdom lacks the pointer capture and scrolling APIs Radix and vaul rely on.
Object.assign(Element.prototype, {
  hasPointerCapture: () => false,
  setPointerCapture: () => undefined,
  releasePointerCapture: () => undefined,
  scrollIntoView: () => undefined,
});

// vaul reads the computed `transform` of the drawer, falling back to vendor
// prefixed names; jsdom leaves it empty where browsers answer `none`.
Object.defineProperty(CSSStyleDeclaration.prototype, 'mozTransform', {
  configurable: true,
  get: () => 'none',
});

installIntersectionObserver();

// jsdom cannot receive server-sent events.
Object.assign(globalThis, { EventSource: MockEventSource });

// Animations end at once.
MotionGlobalConfig.skipAnimations = true;

// jsdom has no canvas to draw confetti on.
vi.mock('canvas-confetti', () => ({
  create: vi.fn(() => Object.assign(vi.fn(), { reset: vi.fn() })),
}));
