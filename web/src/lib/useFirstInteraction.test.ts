import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useFirstInteraction } from './useFirstInteraction';

describe('useFirstInteraction', () => {
  it('is true right away when inactive', () => {
    const { result } = renderHook(() => useFirstInteraction(false));
    expect(result.current).toBe(true);
  });

  it('waits for the first user interaction', () => {
    const { result } = renderHook(() => useFirstInteraction(true));
    expect(result.current).toBe(false);
    act(() => {
      window.dispatchEvent(new Event('pointerdown'));
    });
    expect(result.current).toBe(true);
  });

  it('counts a scroll as interaction', () => {
    const { result } = renderHook(() => useFirstInteraction(true));
    act(() => {
      window.dispatchEvent(new Event('scroll'));
    });
    expect(result.current).toBe(true);
  });
});
