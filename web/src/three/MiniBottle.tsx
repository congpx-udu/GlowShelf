import { useMemo, useRef, type ReactNode } from 'react';
import { useFrame } from '@react-three/fiber';
import { Float } from '@react-three/drei';
import type { Group } from 'three';
import { SerumBottle } from './CosmeticModels';
import { SceneCanvas } from './SceneCanvas';
import { Studio } from './Studio';
import { readPalette } from './palette';

type Props = { dpr: [number, number]; animate: boolean; onReady?: () => void };

function Spinner({ animate, children }: { animate: boolean; children: ReactNode }) {
  const ref = useRef<Group>(null);
  useFrame((_, delta) => {
    if (animate && ref.current) ref.current.rotation.y += delta * 0.5;
  });
  return <group ref={ref}>{children}</group>;
}

/** Chai serum nhỏ xoay chậm cho trạng thái tủ đồ trống (lazy chunk, dùng chung chunk three với hero). */
export default function MiniBottle({ dpr, animate, onReady }: Props) {
  const palette = useMemo(() => readPalette(), []);
  return (
    <SceneCanvas
      dpr={dpr}
      animate={animate}
      onReady={onReady}
      label="Minh hoạ 3D: chai serum"
      camera={{ position: [0, 0.3, 3.4], fov: 45 }}
      className="absolute inset-0"
    >
      <color attach="background" args={[palette.card]} />
      <Studio palette={palette} />
      <Float enabled={animate} speed={1.5} rotationIntensity={0.2} floatIntensity={0.6} floatingRange={[-0.05, 0.05]}>
        <Spinner animate={animate}>
          <SerumBottle palette={palette} position={[0, -0.25, 0]} rotation={[0.12, 0, 0.1]} />
        </Spinner>
      </Float>
    </SceneCanvas>
  );
}
