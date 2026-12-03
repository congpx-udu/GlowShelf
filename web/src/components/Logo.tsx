import { useId } from 'react';

type Size = 'sm' | 'md' | 'lg';

const MARK: Record<Size, string> = { sm: 'size-7', md: 'size-8', lg: 'size-11' };
const WORD: Record<Size, string> = { sm: 'text-xl', md: 'text-2xl', lg: 'text-3xl' };

/**
 * Biểu tượng GlowShelf: gương vòm (vàng champagne) + chai nhỏ (hồng phấn) + lấp lánh.
 * Cùng hình với favicon / icon PWA (web/public/favicon.svg, scripts/gen-icons.mjs). Màu chỉ qua token.
 */
export function LogoMark({ className = 'size-8', title }: { className?: string; title?: string }) {
  const titleId = useId();
  return (
    <svg
      viewBox="0 0 40 40"
      className={`shrink-0 ${className}`}
      role={title ? 'img' : undefined}
      aria-labelledby={title ? titleId : undefined}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      {title && <title id={titleId}>{title}</title>}
      <path d="M8 36V17a12 12 0 0 1 24 0v19" fill="none" className="stroke-gold" strokeWidth="2.4" strokeLinecap="round" />
      <line x1="5" y1="36" x2="35" y2="36" className="stroke-gold" strokeWidth="2.4" strokeLinecap="round" />
      <rect x="16.5" y="22" width="7" height="12" rx="2.2" className="fill-primary" />
      <rect x="18" y="18.5" width="4" height="3.5" rx="1" className="fill-gold" />
      <path d="M27 9.5l1 2.6 2.6 1-2.6 1-1 2.6-1-2.6-2.6-1 2.6-1z" className="fill-primary" />
    </svg>
  );
}

/** Logo đầy đủ (biểu tượng + chữ GlowShelf). `wordmark={false}` chỉ hiện biểu tượng (vẫn có tên cho trình đọc màn hình). */
export function Logo({ size = 'md', wordmark = true, className = '' }: { size?: Size; wordmark?: boolean; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-sm font-heading font-semibold leading-none text-foreground ${className}`}>
      <LogoMark className={MARK[size]} />
      {wordmark ? <span className={`${WORD[size]} tracking-[0.01em]`}>GlowShelf</span> : <span className="sr-only">GlowShelf</span>}
    </span>
  );
}
