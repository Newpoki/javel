import { act, renderHook } from '@testing-library/react';
import { renderToString } from 'react-dom/server';

import { APPLY_THEME_SCRIPT, applyTheme, readTheme, useTheme } from './use-theme.ts';

function ThemeName() {
  return useTheme().theme;
}

describe('useTheme', () => {
  afterEach(() => {
    localStorage.clear();
    applyTheme('light');
  });

  it('defaults to the light theme when the system has no preference', () => {
    const { result } = renderHook(() => useTheme());

    expect(result.current.theme).toBe('light');
  });

  it('applies and remembers the chosen theme', () => {
    const { result } = renderHook(() => useTheme());

    act(() => {
      result.current.setTheme('dark');
    });

    expect(result.current.theme).toBe('dark');
    expect(readTheme()).toBe('dark');
    expect(document.documentElement).toHaveClass('dark');
  });

  it('renders on the server, where no theme is stored', () => {
    expect(renderToString(<ThemeName />)).toBe('light');
  });
});

describe('APPLY_THEME_SCRIPT', () => {
  afterEach(() => {
    localStorage.clear();
    applyTheme('light');
  });

  it('applies the stored theme', () => {
    localStorage.setItem('javel.theme', 'dark');

    // Runs the script as the page does, from an inline <script>.
    const script = document.createElement('script');
    script.textContent = APPLY_THEME_SCRIPT;
    document.head.append(script);
    script.remove();

    expect(document.documentElement).toHaveClass('dark');
    expect(document.documentElement.style.colorScheme).toBe('dark');
  });
});
