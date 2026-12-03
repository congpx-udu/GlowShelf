import { lazy, Suspense, useState } from 'react';
import { SceneErrorBoundary } from './SceneErrorBoundary';
import { useFirstInteraction } from '../lib/useFirstInteraction';
import { useIdle } from '../lib/useIdle';
import { useMediaQuery } from '../lib/useMediaQuery';
import { MOBILE_QUERY, useCanRender3D } from '../three/useCanRender3D';

// three.js + R3F nằm trong chunk riêng, chỉ tải khi trình duyệt rảnh và thiết bị đủ khả năng.
// Mobile (< 768px): đợi thêm tương tác đầu tiên (chạm/cuộn) -> first load không phải tải + parse ~1 MB JS (Lighthouse mobile).
const HeroScene = lazy(() => import('../three/HeroScene'));

/**
 * Ảnh minh hoạ tĩnh (SVG) cùng bố cục với cảnh 3D: hiện ngay ở first paint,
 * và là bản cố định cho máy không có WebGL. Màu chỉ qua class token (fill-*).
 */
export function HeroIllustration() {
  return (
    <svg viewBox="0 0 400 400" role="img" aria-label="Minh hoạ: chai serum, thỏi son và chai nước hoa" className="size-full">
      {/* Chai serum: thân thuỷ tinh hồng nhạt, dung dịch hồng, cổ + nắp bóp champagne */}
      <g transform="rotate(-8 83 196)">
        <rect x="70" y="70" width="26" height="48" rx="13" className="fill-primary" opacity="0.9" />
        <rect x="66" y="116" width="35" height="19" rx="3" className="fill-gold" />
        <path d="M68 134 H99 L120 148 H47 Z" className="fill-primary" opacity="0.22" />
        <rect x="47" y="148" width="73" height="96" rx="10" className="fill-primary" opacity="0.14" />
        <rect x="47.75" y="148.75" width="71.5" height="94.5" rx="9.25" fill="none" className="stroke-primary" strokeOpacity="0.5" strokeWidth="1.5" />
        <rect x="52" y="176" width="63" height="64" rx="8" className="fill-primary" opacity="0.42" />
        <rect x="56" y="156" width="7" height="78" rx="3.5" className="fill-foreground" opacity="0.22" />
      </g>
      {/* Chai nước hoa: khối thuỷ tinh, nắp cầu champagne */}
      <g>
        <circle cx="204" cy="132" r="25" className="fill-gold" />
        <circle cx="196" cy="124" r="7" className="fill-foreground" opacity="0.35" />
        <rect x="192" y="151" width="24" height="15" rx="3" className="fill-gold" opacity="0.7" />
        <rect x="156" y="165" width="96" height="104" rx="16" className="fill-primary" opacity="0.14" />
        <rect x="156.75" y="165.75" width="94.5" height="102.5" rx="15.25" fill="none" className="stroke-primary" strokeOpacity="0.5" strokeWidth="1.5" />
        <rect x="165" y="197" width="78" height="66" rx="10" className="fill-glow" />
        <rect x="165" y="197" width="78" height="66" rx="10" className="fill-primary" opacity="0.28" />
        <rect x="164" y="173" width="8" height="86" rx="4" className="fill-foreground" opacity="0.22" />
      </g>
      {/* Thỏi son: đầu son hồng, vòng champagne, vỏ mận */}
      <g transform="rotate(16 317 183)">
        <path d="M300 166 V114 L335 133 V166 Z" className="fill-primary" />
        <rect x="296" y="164" width="42" height="25" rx="3" className="fill-gold" opacity="0.8" />
        <rect x="290" y="187" width="54" height="6" rx="2" className="fill-gold" />
        <rect x="291" y="192" width="52" height="62" rx="5" className="fill-muted" />
        <rect x="297" y="196" width="6" height="54" rx="3" className="fill-foreground" opacity="0.16" />
      </g>
    </svg>
  );
}

/** Khung hero cố định tỉ lệ 1:1 (không CLS): fallback tĩnh trước, cảnh 3D mờ dần lên khi sẵn sàng. */
export function HeroVisual({ className = '' }: { className?: string }) {
  const { enabled, dpr, animate } = useCanRender3D();
  const idle = useIdle();
  const isMobile = useMediaQuery(MOBILE_QUERY);
  const interacted = useFirstInteraction(isMobile);
  const [ready, setReady] = useState(false);

  return (
    <div className={`relative mx-auto aspect-square w-full max-w-[32rem] ${className}`}>
      {enabled && idle && interacted && (
        <SceneErrorBoundary>
          <Suspense fallback={null}>
            <HeroScene dpr={dpr} animate={animate} onReady={() => setReady(true)} />
          </Suspense>
        </SceneErrorBoundary>
      )}
      <div
        aria-hidden={ready || undefined}
        className={`hero-orb pointer-events-none absolute inset-0 transition-opacity duration-500 ease-out ${ready ? 'opacity-0' : 'opacity-100'}`}
      >
        <HeroIllustration />
      </div>
    </div>
  );
}
