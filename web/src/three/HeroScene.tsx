import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Float } from '@react-three/drei';
import { CanvasTexture, MathUtils, SRGBColorSpace, type Group } from 'three';
import { Lipstick, PerfumeBottle, SerumBottle } from './CosmeticModels';
import { SceneCanvas } from './SceneCanvas';
import { Studio } from './Studio';
import { readPalette, withAlpha, type ScenePalette } from './palette';
import { MOBILE_QUERY } from './useCanRender3D';

type Props = {
  dpr: [number, number];
  animate: boolean;
  onReady?: () => void;
};

type Tilt = { x: number; y: number };

/**
 * Hướng nghiêng mục tiêu (-1..1): theo con trỏ trên máy có chuột; trên mobile theo
 * `deviceorientation` CHỈ khi trình duyệt không bắt xin quyền (Android). iOS 13+ cần
 * DeviceOrientationEvent.requestPermission() từ thao tác người dùng -> bỏ qua, không bao giờ hỏi lúc tải.
 */
function useTiltTarget(enabled: boolean) {
  const target = useRef<Tilt>({ x: 0, y: 0 });

  useEffect(() => {
    if (!enabled) {
      target.current = { x: 0, y: 0 };
      return;
    }
    const onPointer = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      target.current = {
        x: (e.clientX / window.innerWidth) * 2 - 1,
        y: (e.clientY / window.innerHeight) * 2 - 1,
      };
    };
    window.addEventListener('pointermove', onPointer, { passive: true });

    const DOE = (window as { DeviceOrientationEvent?: { requestPermission?: unknown } }).DeviceOrientationEvent;
    const canTiltWithoutPrompt = DOE !== undefined && typeof DOE.requestPermission !== 'function';
    const useOrientation = canTiltWithoutPrompt && window.matchMedia(MOBILE_QUERY).matches;
    const onOrientation = (e: DeviceOrientationEvent) => {
      if (e.gamma == null || e.beta == null) return;
      target.current = {
        x: MathUtils.clamp(e.gamma / 30, -1, 1),
        // Cầm máy thường nghiêng ~45 độ về phía người dùng.
        y: MathUtils.clamp((e.beta - 45) / 30, -1, 1),
      };
    };
    if (useOrientation) window.addEventListener('deviceorientation', onOrientation, { passive: true });

    return () => {
      window.removeEventListener('pointermove', onPointer);
      if (useOrientation) window.removeEventListener('deviceorientation', onOrientation);
    };
  }, [enabled]);

  return target;
}

/**
 * Quầng mận vẽ bằng Canvas 2D từ token, dán lên một ĐĨA tròn đục phía sau sản phẩm.
 * - Đục (không trong suốt) để thuỷ tinh (transmission) khúc xạ được màu mận, không bị "bạc" như khi nhìn xuyên ra nền trong suốt.
 * - Tròn và tắt dần đúng về --color-background ở mép đĩa; phần còn lại của canvas trong suốt (SceneCanvas transparent)
 *   -> nền trang hiện xuyên qua, không có khung chữ nhật nào (lỗi "hộp mờ" sau hero trước đây).
 */
function useGlowTexture(palette: ScenePalette) {
  const texture = useMemo(() => {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = palette.background;
      ctx.fillRect(0, 0, size, size);
      // Texture phủ đúng hình vuông bao đĩa: bán kính 0.5 = mép đĩa. Quầng tắt hẳn trước 0.48.
      const blobs: [number, number, number, string][] = [
        [0.5, 0.49, 0.47, withAlpha(palette.glow, 0.95)],
        [0.5, 0.53, 0.3, withAlpha(palette.rose, 0.12)],
      ];
      for (const [cx, cy, r, color] of blobs) {
        const g = ctx.createRadialGradient(cx * size, cy * size, 0, cx * size, cy * size, r * size);
        g.addColorStop(0, color);
        g.addColorStop(1, withAlpha(palette.background, 0));
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, size, size);
      }
    }
    const t = new CanvasTexture(canvas);
    t.colorSpace = SRGBColorSpace;
    return t;
  }, [palette]);
  useEffect(() => () => texture.dispose(), [texture]);
  return texture;
}

/** Đĩa nền r = 3.2 ở z = -2.5 (khung nhìn ở độ sâu đó cao ~6.5): vừa lọt khung, mép đĩa đã là màu nền. */
function Backdrop({ palette }: { palette: ScenePalette }) {
  const map = useGlowTexture(palette);
  return (
    <mesh position={[0, 0.05, -2.5]}>
      <circleGeometry args={[3.2, 96]} />
      <meshBasicMaterial map={map} toneMapped={false} />
    </mesh>
  );
}

function Products({ palette, animate }: { palette: ScenePalette; animate: boolean }) {
  const group = useRef<Group>(null);
  const tilt = useTiltTarget(animate);

  useFrame((_, delta) => {
    const g = group.current;
    if (!g) return;
    // Giảm dần (damp) về hướng mục tiêu: mượt, không giật theo từng sự kiện con trỏ.
    g.rotation.y = MathUtils.damp(g.rotation.y, tilt.current.x * 0.35, 3, delta);
    g.rotation.x = MathUtils.damp(g.rotation.x, tilt.current.y * 0.18, 3, delta);
  });

  return (
    <group ref={group}>
      <Float enabled={animate} speed={1.4} rotationIntensity={0.35} floatIntensity={0.7} floatingRange={[-0.08, 0.08]}>
        <SerumBottle palette={palette} position={[-1.35, 0.05, -0.1]} rotation={[0.08, 0.4, 0.14]} />
      </Float>
      <Float enabled={animate} speed={1.1} rotationIntensity={0.25} floatIntensity={0.6} floatingRange={[-0.06, 0.1]}>
        <PerfumeBottle palette={palette} position={[0.05, -0.2, 0.45]} rotation={[0.05, -0.35, 0]} />
      </Float>
      <Float enabled={animate} speed={1.7} rotationIntensity={0.4} floatIntensity={0.8} floatingRange={[-0.1, 0.06]}>
        <Lipstick palette={palette} position={[1.35, 0.2, -0.25]} rotation={[0.1, 0.6, -0.28]} />
      </Float>
    </group>
  );
}

/** Hero 3D (lazy chunk riêng): chai serum, thỏi son, chai nước hoa lơ lửng. */
export default function HeroScene({ dpr, animate, onReady }: Props) {
  const palette = useMemo(() => readPalette(), []);
  return (
    <SceneCanvas
      dpr={dpr}
      animate={animate}
      onReady={onReady}
      label="Minh hoạ 3D: chai serum, thỏi son và chai nước hoa lơ lửng"
      camera={{ position: [0, 0.15, 6], fov: 42 }}
      className="absolute inset-0"
      transparent
    >
      <Studio palette={palette} />
      <Backdrop palette={palette} />
      <Products palette={palette} animate={animate} />
    </SceneCanvas>
  );
}
