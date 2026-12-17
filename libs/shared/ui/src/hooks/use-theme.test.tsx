import { act, renderHook } from '@testing-library/react';

import { applyTheme, readTheme, useTheme } from './use-theme.ts';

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
});
