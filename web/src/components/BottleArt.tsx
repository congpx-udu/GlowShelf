/**
 * Hình chai mỹ phẩm (bóng mờ) dùng khi sản phẩm chưa có ảnh hoặc ảnh lỗi: thay icon "ảnh hỏng".
 * Nền gradient mận (.thumb-bg) + chai thuỷ tinh hồng nhạt, nắp champagne như mockup Rose Noir.
 */
export function BottleArt({ className = '', label = 'Chưa có ảnh' }: { className?: string; label?: string }) {
  return (
    <div className={`thumb-bg grid size-full place-items-center ${className}`}>
      <svg viewBox="0 0 80 120" className="h-1/2 max-h-40 w-auto" role="img" aria-label={label}>
        <rect x="31" y="14" width="18" height="16" rx="4" className="fill-gold" opacity="0.85" />
        <rect x="35" y="28" width="10" height="8" rx="1.5" className="fill-gold" opacity="0.55" />
        <rect x="16" y="36" width="48" height="74" rx="14" className="fill-primary" opacity="0.16" />
        <rect x="16.75" y="36.75" width="46.5" height="72.5" rx="13.25" fill="none" className="stroke-primary" strokeOpacity="0.45" strokeWidth="1.5" />
        <rect x="22" y="44" width="5" height="54" rx="2.5" className="fill-foreground" opacity="0.18" />
        <rect x="24" y="66" width="32" height="18" rx="3" className="fill-primary" opacity="0.22" />
      </svg>
    </div>
  );
}
