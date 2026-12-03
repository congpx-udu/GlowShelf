import { Color, SRGBColorSpace } from 'three';

/** Màu cảnh 3D đọc từ token CSS (:root) lúc chạy, để không có hex thô trong component. */
export type ScenePalette = {
  primary: string;
  primaryStrong: string;
  secondary: string;
  accent: string;
  background: string;
  card: string;
  foreground: string;
  border: string;
};

const TOKENS: Record<keyof ScenePalette, string> = {
  primary: '--color-primary',
  primaryStrong: '--color-primary-strong',
  secondary: '--color-secondary',
  accent: '--color-accent',
  background: '--color-background',
  card: '--color-card',
  foreground: '--color-foreground',
  border: '--color-border',
};

export function readPalette(root: Element = document.documentElement): ScenePalette {
  const style = getComputedStyle(root);
  const out = {} as ScenePalette;
  for (const [key, token] of Object.entries(TOKENS) as [keyof ScenePalette, string][]) {
    // Token thiếu (vd. môi trường test không có CSS) -> trắng trung tính thay vì lỗi.
    out[key] = style.getPropertyValue(token).trim() || 'white';
  }
  return out;
}

/** "rgba(r,g,b,a)" từ một màu token, dùng cho gradient Canvas 2D. */
export function withAlpha(color: string, alpha: number): string {
  // Color lưu nội bộ ở linear; lấy lại giá trị sRGB cho Canvas 2D.
  const { r, g, b } = new Color(color).getRGB({ r: 0, g: 0, b: 0 }, SRGBColorSpace);
  return `rgba(${Math.round(r * 255)}, ${Math.round(g * 255)}, ${Math.round(b * 255)}, ${alpha})`;
}
