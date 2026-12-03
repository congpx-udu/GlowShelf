import { lazy, Suspense, useState } from 'react';
import { SceneErrorBoundary } from './SceneErrorBoundary';
import { useIdle } from '../lib/useIdle';
import { useCanRender3D } from '../three/useCanRender3D';

// three.js + R3F nằm trong chunk riêng, chỉ tải khi trình duyệt rảnh và thiết bị đủ khả năng.
const HeroScene = lazy(() => import('../three/HeroScene'));

/**
 * Ảnh minh hoạ tĩnh (SVG) cùng bố cục với cảnh 3D: hiện ngay ở first paint,
 * và là bản cố định cho máy không có WebGL. Màu chỉ qua class token (fill-*).
 */
export function HeroIllustration() {
  return (
    <svg viewBox="0 0 400 400" role="img" aria-label="Minh hoạ: chai serum, thỏi son và chai nước hoa" className="size-full">
      {/* Chai serum */}
      <g transform="rotate(-8 83 196)">
        <rect x="70" y="70" width="26" height="48" rx="13" className="fill-primary-strong" />
        <rect x="66" y="116" width="35" height="19" rx="3" className="fill-accent" />
        <path d="M68 134 H99 L120 148 H47 Z" className="fill-secondary" opacity="0.7" />
        <rect x="47" y="148" width="73" height="96" rx="10" className="fill-secondary" opacity="0.55" />
        <rect x="52" y="176" width="63" height="64" rx="8" className="fill-primary" />
        <rect x="56" y="156" width="8" height="78" rx="4" className="fill-card" opacity="0.7" />
      </g>
      {/* Chai nước hoa */}
      <g>
        <circle cx="204" cy="132" r="25" className="fill-primary" />
        <circle cx="196" cy="124" r="8" className="fill-card" opacity="0.55" />
        <rect x="192" y="151" width="24" height="15" rx="3" className="fill-accent" />
        <rect x="156" y="165" width="96" height="104" rx="16" className="fill-border" opacity="0.75" />
        <rect x="165" y="197" width="78" height="66" rx="10" className="fill-accent" opacity="0.85" />
        <rect x="164" y="173" width="9" height="86" rx="4.5" className="fill-card" opacity="0.7" />
      </g>
      {/* Thỏi son */}
      <g transform="rotate(16 317 183)">
        <path d="M300 166 V114 L335 133 V166 Z" className="fill-primary-strong" />
        <rect x="296" y="164" width="42" height="25" rx="3" className="fill-secondary" />
        <rect x="290" y="187" width="54" height="6" rx="2" className="fill-accent" />
        <rect x="291" y="192" width="52" height="62" rx="5" className="fill-card" />
        <rect x="297" y="196" width="7" height="54" rx="3.5" className="fill-border" />
      </g>
    </svg>
  );
}

/** Khung hero cố định tỉ lệ 1:1 (không CLS): fallback tĩnh trước, cảnh 3D mờ dần lên khi sẵn sàng. */
export function HeroVisual() {
  const { enabled, dpr, animate } = useCanRender3D();
  const idle = useIdle();
  const [ready, setReady] = useState(false);

  return (
    <div className="edge-fade relative mx-auto aspect-square w-full max-w-[32rem]">
      {enabled && idle && (
        <SceneErrorBoundary>
          <Suspense fallback={null}>
            <HeroScene dpr={dpr} animate={animate} onReady={() => setReady(true)} />
          </Suspense>
        </SceneErrorBoundary>
      )}
      <div
        aria-hidden={ready || undefined}
        className={`hero-glow pointer-events-none absolute inset-0 transition-opacity duration-500 ease-out ${ready ? 'opacity-0' : 'opacity-100'}`}
      >
        <HeroIllustration />
      </div>
    </div>
  );
}
