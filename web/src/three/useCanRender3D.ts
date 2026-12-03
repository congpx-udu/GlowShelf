import { useState } from 'react';
import { useMediaQuery } from '../lib/useMediaQuery';

export type Render3DCapability = {
  /** Có nên dựng canvas 3D không (có WebGL và máy không quá yếu). */
  enabled: boolean;
  /** Khoảng devicePixelRatio cho `<Canvas dpr>`: mobile thấp hơn để tiết kiệm GPU/pin. */
  dpr: [number, number];
  /** false khi người dùng bật prefers-reduced-motion: cảnh đứng yên, frameloop="demand". */
  animate: boolean;
};

export const MOBILE_QUERY = '(max-width: 767px)';
export const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

/** Thử tạo context WebGL rồi giải phóng ngay để không giữ slot context của trình duyệt. */
export function hasWebGL(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const ctx = (canvas.getContext('webgl2') ?? canvas.getContext('webgl')) as WebGLRenderingContext | null;
    if (!ctx) return false;
    ctx.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}

function isCapableDevice(): boolean {
  const cores = typeof navigator === 'undefined' ? undefined : navigator.hardwareConcurrency;
  // Trình duyệt không báo số nhân -> không loại trừ.
  if (typeof cores === 'number' && cores > 0 && cores <= 2) return false;
  return hasWebGL();
}

export function useCanRender3D(): Render3DCapability {
  // Kiểm tra WebGL/CPU một lần cho mỗi lần mount (không đổi trong vòng đời trang).
  const [capable] = useState(isCapableDevice);
  const isMobile = useMediaQuery(MOBILE_QUERY);
  const reducedMotion = useMediaQuery(REDUCED_MOTION_QUERY);
  return {
    enabled: capable,
    dpr: isMobile ? [1, 1.5] : [1, 2],
    animate: !reducedMotion,
  };
}
