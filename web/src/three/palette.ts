import { Color, SRGBColorSpace } from 'three';

/** Màu cảnh 3D đọc từ token CSS (:root) lúc chạy, để không có hex thô trong component. */
export type ScenePalette = {
  /** Hồng phấn: dung dịch, đầu son, đèn viền trái. */
  rose: string;
  /** Hồng nhạt hơn: tint thuỷ tinh. */
  roseLight: string;
  /** Champagne: nắp, vòng kim loại, đèn viền phải. */
  gold: string;
  /** Mận đậm: vỏ son, nền hồng nhạt. */
  plum: string;
  /** Quầng sáng mận sau sản phẩm. */
  glow: string;
  background: string;
  card: string;
  /** Kem ấm: đèn chính. */
  foreground: string;
};

const TOKENS: Record<keyof ScenePalette, string> = {
  rose: '--color-primary',
  roseLight: '--color-primary-strong',
  gold: '--color-gold',
  plum: '--color-primary-soft',
  glow: '--color-glow',
  background: '--color-background',
  card: '--color-card',
  foreground: '--color-foreground',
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
