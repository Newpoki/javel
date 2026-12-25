import '@testing-library/jest-dom/vitest';
import { MockEventSource } from '@javel/shared-data/mocks';
import { installChartStubs } from '@javel/shared-ui/testing';
import { configure } from '@testing-library/react';
import { MotionGlobalConfig } from 'motion/react';

// The CI runs the tests of every project at once, which may keep a page loading for more than
// the second Testing Library waits by default.
configure({ asyncUtilTimeout: 3000 });

installChartStubs();

// Animations end at once.
MotionGlobalConfig.skipAnimations = true;

// jsdom lacks the pointer capture APIs vaul relies on.
Object.assign(Element.prototype, {
  setPointerCapture: () => undefined,
  releasePointerCapture: () => undefined,
});

// vaul reads the computed `transform` of the drawer, falling back to vendor
// prefixed names; jsdom leaves it empty where browsers answer `none`.
Object.defineProperty(CSSStyleDeclaration.prototype, 'mozTransform', {
  configurable: true,
  get: () => 'none',
});

// jsdom cannot receive server-sent events. Before each test, some taking their stubs away.
beforeEach(() => {
  vi.stubGlobal('EventSource', MockEventSource);
});
