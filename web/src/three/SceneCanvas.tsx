import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { NeutralToneMapping } from 'three';

type Props = {
  dpr: [number, number];
  animate: boolean;
  /** Mô tả cho trình đọc màn hình (canvas WebGL không tự có nội dung truy cập được). */
  label: string;
  camera: { position: [number, number, number]; fov: number };
  className?: string;
  /**
   * Canvas trong suốt (alpha): nền trang hiện xuyên qua, không có khung chữ nhật nào.
   * Dùng cho hero (vật thể "nổi" thẳng trên nền trang); khi đó cảnh không được đặt <color attach="background">.
   */
  transparent?: boolean;
  /** Gọi một lần sau khung hình đầu tiên, để phía ngoài ẩn ảnh fallback. */
  onReady?: () => void;
  children: ReactNode;
};

/** true khi phần tử nằm trong viewport và tab đang hiện -> mới cần render. */
function useOnScreen(ref: RefObject<HTMLElement | null>): boolean {
  const [inView, setInView] = useState(true);
  const [pageVisible, setPageVisible] = useState(() => typeof document === 'undefined' || !document.hidden);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([entry]) => setInView(Boolean(entry?.isIntersecting)), { rootMargin: '64px' });
    io.observe(el);
    return () => io.disconnect();
  }, [ref]);

  useEffect(() => {
    const onChange = () => setPageVisible(!document.hidden);
    document.addEventListener('visibilitychange', onChange);
    return () => document.removeEventListener('visibilitychange', onChange);
  }, []);

  return inView && pageVisible;
}

/** Vẽ lại một khung khi chế độ render đổi (vd. quay lại viewport ở frameloop="demand"). */
function InvalidateOn({ dep }: { dep: string }) {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => invalidate(), [dep, invalidate]);
  return null;
}

function ReadySignal({ onReady }: { onReady?: () => void }) {
  const done = useRef(false);
  useFrame(() => {
    if (done.current) return;
    done.current = true;
    // Đợi khung hình đã thực sự lên màn hình rồi mới báo.
    requestAnimationFrame(() => onReady?.());
  });
  return null;
}

/**
 * Canvas R3F dùng chung: DPR theo thiết bị, dừng hẳn khi ngoài màn hình / tab ẩn,
 * frameloop="demand" khi giảm chuyển động (chỉ vẽ lại khi cần).
 */
export function SceneCanvas({ dpr, animate, label, camera, className = '', transparent = false, onReady, children }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const active = useOnScreen(ref);
  const frameloop = !active ? 'never' : animate ? 'always' : 'demand';

  return (
    <div ref={ref} role="img" aria-label={label} className={className}>
      <Canvas
        dpr={dpr}
        frameloop={frameloop}
        camera={{ ...camera, near: 0.1, far: 50 }}
        gl={{ antialias: true, alpha: transparent, powerPreference: 'default', toneMapping: NeutralToneMapping }}
        // Canvas trang trí: không bắt sự kiện con trỏ, không chiếm focus.
        style={{ pointerEvents: 'none' }}
        aria-hidden="true"
      >
        <InvalidateOn dep={frameloop} />
        <ReadySignal onReady={onReady} />
        {children}
      </Canvas>
    </div>
  );
}
