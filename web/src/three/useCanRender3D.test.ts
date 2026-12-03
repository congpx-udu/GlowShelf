import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useCanRender3D } from './useCanRender3D';

type Env = { width: number; reducedMotion: boolean };

/** matchMedia giả: hiểu (min-width), (max-width) và prefers-reduced-motion theo env. */
function stubMatchMedia(env: Env) {
  vi.stubGlobal('matchMedia', (query: string) => {
    let matches = true;
    const min = /min-width:\s*(\d+)px/.exec(query);
    const max = /max-width:\s*(\d+)px/.exec(query);
    if (min) matches &&= env.width >= Number(min[1]);
    if (max) matches &&= env.width <= Number(max[1]);
    if (query.includes('prefers-reduced-motion')) matches = env.reducedMotion;
    return {
      matches,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    } as MediaQueryList;
  });
}

function stubWebGL(available: boolean) {
  const fakeCtx = { getExtension: () => ({ loseContext: () => {} }) };
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(((type: string) =>
    available && (type === 'webgl2' || type === 'webgl') ? fakeCtx : null) as never);
}

function stubCores(n: number) {
  vi.spyOn(window.navigator, 'hardwareConcurrency', 'get').mockReturnValue(n);
}

describe('useCanRender3D', () => {
  beforeEach(() => {
    stubMatchMedia({ width: 1280, reducedMotion: false });
    stubWebGL(true);
    stubCores(8);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('bật 3D và animation trên máy bàn có WebGL', () => {
    const { result } = renderHook(() => useCanRender3D());
    expect(result.current).toEqual({ enabled: true, dpr: [1, 2], animate: true });
  });

  it('animate=false khi prefers-reduced-motion: reduce', () => {
    stubMatchMedia({ width: 1280, reducedMotion: true });
    const { result } = renderHook(() => useCanRender3D());
    expect(result.current.animate).toBe(false);
    expect(result.current.enabled).toBe(true);
  });

  it('enabled=false khi không có WebGL', () => {
    stubWebGL(false);
    const { result } = renderHook(() => useCanRender3D());
    expect(result.current.enabled).toBe(false);
  });

  it('enabled=false khi máy chỉ có <= 2 nhân', () => {
    stubCores(2);
    const { result } = renderHook(() => useCanRender3D());
    expect(result.current.enabled).toBe(false);
  });

  it('dpr [1, 1.5] ở màn hình 375px', () => {
    stubMatchMedia({ width: 375, reducedMotion: false });
    const { result } = renderHook(() => useCanRender3D());
    expect(result.current.dpr).toEqual([1, 1.5]);
  });

  it('dpr [1, 2] từ 768px', () => {
    stubMatchMedia({ width: 768, reducedMotion: false });
    const { result } = renderHook(() => useCanRender3D());
    expect(result.current.dpr).toEqual([1, 2]);
  });
});
