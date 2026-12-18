import '@testing-library/jest-dom/vitest';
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

// Animations end at once.
MotionGlobalConfig.skipAnimations = true;
