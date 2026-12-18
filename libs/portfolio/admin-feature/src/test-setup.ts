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

// Nor does jsdom lay anything out: the text editor asks where its text is.
const noRects = () => document.createElement('div').getClientRects();
document.elementFromPoint = () => null;
Range.prototype.getClientRects = noRects;
Range.prototype.getBoundingClientRect = () => new DOMRect();
// ProseMirror asks for the rectangles of nodes it takes for elements.
Object.assign(Text.prototype, { getClientRects: noRects });
