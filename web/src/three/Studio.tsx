import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import {
  BoxGeometry,
  Color,
  Mesh,
  MeshBasicMaterial,
  PMREMGenerator,
  PlaneGeometry,
  RingGeometry,
  Scene,
  BackSide,
  DoubleSide,
} from 'three';
import type { ScenePalette } from './palette';

/**
 * Environment map "studio" Rose Noir dựng thủ tục: một phòng hộp màu nền + các tấm đèn phát sáng
 * (giống Lightformer) theo màu token, nén qua PMREM MỘT lần khi mount.
 * Không tải HDR từ CDN và không kéo loader HDR/EXR/gainmap của drei <Environment> vào bundle.
 */
function useStudioEnvironment(palette: ScenePalette) {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const invalidate = useThree((s) => s.invalidate);

  useEffect(() => {
    const room = new Scene();
    const disposables: { dispose(): void }[] = [];
    const add = (geometry: BoxGeometry | PlaneGeometry | RingGeometry, color: string, intensity: number) => {
      const material = new MeshBasicMaterial({
        color: new Color(color).multiplyScalar(intensity),
        side: geometry instanceof BoxGeometry ? BackSide : DoubleSide,
        toneMapped: false,
      });
      disposables.push(geometry, material);
      const mesh = new Mesh(geometry, material);
      room.add(mesh);
      return mesh;
    };

    // Phòng tối màu mận (Rose Noir): thuỷ tinh chỉ bắt các vệt đèn, không bị "bạc" như nền sáng.
    add(new BoxGeometry(20, 20, 20), palette.glow, 0.35);
    // Đèn chính kem ấm phía trên, đèn viền hồng phấn / champagne hai bên: vệt sáng dài trên thuỷ tinh.
    const key = add(new PlaneGeometry(8, 3), palette.foreground, 2.6);
    key.position.set(0, 6, 2);
    key.rotation.x = Math.PI / 2;
    const left = add(new PlaneGeometry(3, 6), palette.rose, 2);
    left.position.set(-6, 1, 1);
    left.rotation.y = Math.PI / 2;
    const right = add(new PlaneGeometry(3, 6), palette.gold, 1.8);
    right.position.set(6, 0, 1);
    right.rotation.y = -Math.PI / 2;
    const ring = add(new RingGeometry(1.6, 2.2, 32), palette.roseLight, 1.2);
    ring.position.set(0, 0, 7);

    const pmrem = new PMREMGenerator(gl);
    const target = pmrem.fromScene(room, 0.03);
    scene.environment = target.texture;
    invalidate();

    return () => {
      if (scene.environment === target.texture) scene.environment = null;
      target.dispose();
      pmrem.dispose();
      disposables.forEach((d) => d.dispose());
    };
  }, [gl, scene, invalidate, palette]);
}

/** Ánh sáng "boutique đêm" theo token + environment thủ tục: đèn chính kem ấm, viền champagne. */
export function Studio({ palette }: { palette: ScenePalette }) {
  useStudioEnvironment(palette);
  return (
    <>
      <ambientLight intensity={0.3} color={palette.roseLight} />
      <directionalLight position={[3, 4, 5]} intensity={1.7} color={palette.foreground} />
      <directionalLight position={[-4, 1, -2]} intensity={1.1} color={palette.gold} />
    </>
  );
}
