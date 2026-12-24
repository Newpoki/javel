import { reveal } from './reveal.ts';

/** An element that far down a page of 5000 pixels, seen through a window of 768. */
function elementAt(top: number): Element {
  const element = document.createElement('div');
  element.getBoundingClientRect = () => new DOMRect(0, top, 300, 56);
  document.body.append(element);
  return element;
}

const scrollTo = vi.fn<(options: ScrollToOptions) => void>();
const reduceMotion = (matches: boolean) => {
  vi.stubGlobal('matchMedia', () => ({ matches }));
};

beforeEach(() => {
  vi.stubGlobal('scrollTo', scrollTo);
  vi.stubGlobal('innerHeight', 768);
  reduceMotion(false);
  vi.spyOn(document.documentElement, 'scrollHeight', 'get').mockReturnValue(5000);
});
afterEach(() => {
  document.body.replaceChildren();
  scrollTo.mockReset();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const revealed = (element: Element) =>
  new Promise<void>((resolve) => {
    reveal(element, resolve);
  });

describe('reveal', () => {
  it('scrolls smoothly until the element is in the middle of the screen', async () => {
    await revealed(elementAt(2000));

    const positions = scrollTo.mock.calls.map(([{ top }]) => top ?? 0);
    expect(positions.length).toBeGreaterThan(2);
    expect(positions).toEqual(positions.toSorted((a, b) => a - b));
    expect(positions.at(-1)).toBe(1644);
  });

  it('stays where it is when the element is already in full view', async () => {
    await revealed(elementAt(300));

    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('jumps to the element for those who want less motion', async () => {
    reduceMotion(true);
    await revealed(elementAt(2000));

    expect(scrollTo.mock.calls).toEqual([[{ top: 1644, behavior: 'instant' }]]);
  });

  it('waits for the form to be closed', async () => {
    const form = document.createElement('div');
    form.setAttribute('role', 'dialog');
    document.body.append(form);
    const done = revealed(elementAt(2000));

    await new Promise((resolve) => {
      setTimeout(resolve, 100);
    });
    expect(scrollTo).not.toHaveBeenCalled();
    form.remove();
    await done;
    expect(scrollTo).toHaveBeenCalled();
  });

  it('leaves the page to the user who scrolls it', async () => {
    const done = revealed(elementAt(2000));
    await vi.waitFor(() => {
      expect(scrollTo).toHaveBeenCalled();
    });
    window.dispatchEvent(new Event('wheel'));
    await done;

    expect(scrollTo.mock.lastCall?.[0].top).toBeLessThan(1644);
  });
});
