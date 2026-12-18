import { act, render, screen } from '@testing-library/react';
import { useRef } from 'react';

import { useScrollAway } from './use-scroll-away.ts';

function Bar({ pinned = false }: { pinned?: boolean }) {
  const bar = useRef<HTMLElement>(null);
  useScrollAway(bar, pinned);
  return (
    <header ref={bar}>
      <button type="button" aria-label="Menu" />
    </header>
  );
}

const scrollTo = (y: number) => {
  vi.stubGlobal('scrollY', y);
  window.dispatchEvent(new Event('scroll'));
};
const offset = () => document.documentElement.style.getPropertyValue('--app-header-offset');

beforeEach(() => {
  vi.stubGlobal('scrollY', 0);
  vi.stubGlobal('innerHeight', 800);
  vi.spyOn(document.documentElement, 'scrollHeight', 'get').mockReturnValue(2800);
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(57);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  document.body.style.position = '';
});

describe('useScrollAway', () => {
  it('scrolls the bar away with the page, and back as soon as it goes up', () => {
    render(<Bar />);

    scrollTo(20);
    expect(offset()).toBe('-20px');
    scrollTo(500);
    expect(offset()).toBe('-57px');
    scrollTo(470);
    expect(offset()).toBe('-27px');
    scrollTo(300);
    expect(offset()).toBe('0px');
  });

  it('ignores the bounce at both ends of the page', () => {
    render(<Bar />);

    scrollTo(-40);
    scrollTo(0);
    expect(offset()).toBe('');
    scrollTo(2060);
    scrollTo(2000);
    expect(offset()).toBe('-57px');
  });

  it('leaves the bar where it is while a drawer fixes the body', () => {
    render(<Bar />);
    scrollTo(500);

    document.body.style.position = 'fixed';
    scrollTo(0);
    document.body.style.position = '';
    scrollTo(500);

    expect(offset()).toBe('-57px');
  });

  it('shows the bar when the focus enters it, and while pinned', () => {
    const { rerender } = render(<Bar />);

    scrollTo(500);
    act(() => {
      screen.getByRole('button', { name: 'Menu' }).focus();
    });
    expect(offset()).toBe('0px');

    scrollTo(700);
    rerender(<Bar pinned />);
    expect(offset()).toBe('');
    scrollTo(900);
    expect(offset()).toBe('');
  });
});
