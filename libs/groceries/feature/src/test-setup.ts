import '@testing-library/jest-dom/vitest';
import { MockEventSource } from '@javel/shared-data/mocks';
import { configure } from '@testing-library/react';
import { MotionGlobalConfig } from 'motion/react';

import { installIntersectionObserver } from './testing.tsx';

// The CI runs the tests of every project at once, which may keep a page loading for more than
// the second Testing Library waits by default.
configure({ asyncUtilTimeout: 3000 });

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
vi.mock('@javel/shared-ui/lib/confetti', () => ({ throwConfetti: vi.fn(() => vi.fn()) }));
