import type { Category } from '@glowshelf/shared';
import type { ReactNode } from 'react';

/*
 * Hình mỹ phẩm (bóng mờ) cho sản phẩm chưa có ảnh hoặc ảnh lỗi: thay icon "ảnh hỏng".
 * Mỗi danh mục một dáng để tủ đồ không lặp lại: dưỡng da = chai serum ống bóp, trang điểm = thỏi son,
 * cơ thể = tuýp, tóc = chai vòi bơm cao, nước hoa = lọ vuông nắp cầu, khác = hũ kem.
 * Cùng khung 80x120, cùng ngôn ngữ: thân thuỷ tinh hồng nhạt (fill + viền primary), nắp champagne, vệt sáng kem.
 */

const Glass = ({ x, y, w, h, r }: { x: number; y: number; w: number; h: number; r: number }) => (
  <>
    <rect x={x} y={y} width={w} height={h} rx={r} className="fill-primary" opacity="0.16" />
    <rect
      x={x + 0.75}
      y={y + 0.75}
      width={w - 1.5}
      height={h - 1.5}
      rx={Math.max(r - 0.75, 0)}
      fill="none"
      className="stroke-primary"
      strokeOpacity="0.45"
      strokeWidth="1.5"
    />
  </>
);
const Shine = ({ x, y, h }: { x: number; y: number; h: number }) => (
  <rect x={x} y={y} width="4.5" height={h} rx="2.25" className="fill-foreground" opacity="0.18" />
);
const Label = ({ x, y, w, h }: { x: number; y: number; w: number; h: number }) => (
  <rect x={x} y={y} width={w} height={h} rx="3" className="fill-primary" opacity="0.24" />
);

const SHAPES: Record<Category, ReactNode> = {
  // Chai serum: bóp cao su, cổ champagne, thân tròn vai.
  skincare: (
    <>
      <rect x="33" y="8" width="14" height="20" rx="7" className="fill-primary" opacity="0.55" />
      <rect x="30" y="27" width="20" height="10" rx="2.5" className="fill-gold" opacity="0.85" />
      <Glass x={18} y={37} w={44} h={73} r={12} />
      <Label x={24} y={66} w={32} h={20} />
      <Shine x={23} y={44} h={56} />
    </>
  ),
  // Thỏi son: đầu son vát, vòng champagne, vỏ thuỷ tinh mờ.
  makeup: (
    <>
      <path d="M30 46 V22 L50 12 V46 Z" className="fill-primary" opacity="0.7" />
      <rect x="27" y="44" width="26" height="12" rx="2" className="fill-gold" opacity="0.85" />
      <rect x="24" y="55" width="32" height="4" rx="1.5" className="fill-gold" />
      <Glass x={24} y={59} w={32} h={51} r={5} />
      <Shine x={28} y={64} h={40} />
    </>
  ),
  // Tuýp: miệng ép phẳng phía trên, nắp champagne phía dưới.
  body: (
    <>
      <rect x="20" y="8" width="40" height="7" rx="2" className="fill-primary" opacity="0.4" />
      <path d="M20 14 H60 L56 92 H24 Z" className="fill-primary" opacity="0.16" />
      <path
        d="M20.75 14.75 H59.25 L55.3 91.25 H24.7 Z"
        fill="none"
        className="stroke-primary"
        strokeOpacity="0.45"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <rect x="25" y="92" width="30" height="18" rx="4" className="fill-gold" opacity="0.85" />
      <Label x={28} y={40} w={24} h={22} />
      <Shine x={26} y={20} h={62} />
    </>
  ),
  // Chai vòi bơm cao (dầu gội).
  hair: (
    <>
      <path d="M40 10 H56 V15 H44 Z" className="fill-gold" opacity="0.85" />
      <rect x="36" y="10" width="8" height="18" rx="2" className="fill-gold" opacity="0.85" />
      <rect x="32" y="27" width="16" height="9" rx="2.5" className="fill-gold" opacity="0.6" />
      <Glass x={24} y={36} w={32} h={76} r={10} />
      <Label x={28} y={62} w={24} h={26} />
      <Shine x={28} y={42} h={62} />
    </>
  ),
  // Lọ nước hoa: thân vuông, cổ ngắn, nắp cầu champagne.
  perfume: (
    <>
      <circle cx="40" cy="24" r="12" className="fill-gold" opacity="0.85" />
      <circle cx="36" cy="20" r="3.5" className="fill-foreground" opacity="0.3" />
      <rect x="34" y="35" width="12" height="9" rx="2" className="fill-gold" opacity="0.6" />
      <Glass x={14} y={44} w={52} h={62} r={12} />
      <rect x="20" y="62" width="40" height="38" rx="7" className="fill-primary" opacity="0.26" />
      <Shine x={19} y={50} h={50} />
    </>
  ),
  // Hũ kem: nắp rộng champagne, thân thấp.
  other: (
    <>
      <rect x="10" y="50" width="60" height="16" rx="5" className="fill-gold" opacity="0.85" />
      <rect x="12" y="64" width="56" height="4" rx="1.5" className="fill-gold" opacity="0.5" />
      <Glass x={12} y={68} w={56} h={42} r={11} />
      <Label x={20} y={78} w={40} h={20} />
      <Shine x={17} y={73} h={30} />
    </>
  ),
};

export function BottleArt({ category = 'skincare', className = '', label = 'Chưa có ảnh' }: { category?: Category; className?: string; label?: string }) {
  return (
    <div className={`thumb-bg grid size-full place-items-center ${className}`}>
      <svg
        viewBox="0 0 80 120"
        className="h-1/2 max-h-40 w-auto"
        role={label ? 'img' : undefined}
        aria-label={label || undefined}
        aria-hidden={label ? undefined : true}
      >
        {SHAPES[category] ?? SHAPES.other}
      </svg>
    </div>
  );
}
