import { useEffect, useMemo } from 'react';
import { RoundedBox } from '@react-three/drei';
import type { ThreeElements } from '@react-three/fiber';
import { CylinderGeometry } from 'three';
import type { ScenePalette } from './palette';

/*
 * Mô hình mỹ phẩm dựng hoàn toàn từ primitive (không tải file .glb).
 * Ngân sách lưới (skill ui-ux-pro-max, stack threejs): vật thể chính 32-48 cạnh, chi tiết nhỏ 24.
 */
const SEG = 40;
const SEG_SMALL = 24;

type ModelProps = { palette: ScenePalette } & ThreeElements['group'];

/** Thuỷ tinh pastel: truyền sáng + ánh xà cừ + lớp phủ bóng. */
function Glass({ tint }: { tint: string }) {
  return (
    <meshPhysicalMaterial
      color={tint}
      transmission={1}
      thickness={0.5}
      roughness={0.06}
      ior={1.45}
      iridescence={0.55}
      iridescenceIOR={1.3}
      iridescenceThicknessMinimum={120}
      iridescenceThicknessMaximum={420}
      clearcoat={1}
      clearcoatRoughness={0.05}
      attenuationColor={tint}
      attenuationDistance={2.5}
      envMapIntensity={1.1}
    />
  );
}

/** Nhựa/kim loại ngọc trai cho nắp, vỏ son. */
function Pearl({ color, metal = 0.15 }: { color: string; metal?: number }) {
  return (
    <meshPhysicalMaterial
      color={color}
      roughness={0.22}
      metalness={metal}
      clearcoat={1}
      clearcoatRoughness={0.08}
      iridescence={0.8}
      iridescenceIOR={1.4}
      iridescenceThicknessMinimum={180}
      iridescenceThicknessMaximum={520}
    />
  );
}

/** Chất lỏng / son: màu đặc, bóng nhẹ. */
function Satin({ color }: { color: string }) {
  return <meshPhysicalMaterial color={color} roughness={0.32} clearcoat={0.6} clearcoatRoughness={0.2} sheen={0.4} />;
}

/** Chai serum: thân trụ thuỷ tinh, dung dịch bên trong, cổ, nắp bóp. */
export function SerumBottle({ palette, ...group }: ModelProps) {
  return (
    <group {...group}>
      <mesh>
        <cylinderGeometry args={[0.42, 0.42, 1.1, SEG]} />
        <Glass tint={palette.secondary} />
      </mesh>
      <mesh position={[0, -0.14, 0]}>
        <cylinderGeometry args={[0.35, 0.35, 0.74, SEG]} />
        <Satin color={palette.primary} />
      </mesh>
      <mesh position={[0, 0.64, 0]}>
        <cylinderGeometry args={[0.17, 0.42, 0.18, SEG]} />
        <Glass tint={palette.secondary} />
      </mesh>
      <mesh position={[0, 0.83, 0]}>
        <cylinderGeometry args={[0.2, 0.2, 0.2, SEG_SMALL]} />
        <Pearl color={palette.accent} metal={0.55} />
      </mesh>
      <mesh position={[0, 1.13, 0]}>
        <capsuleGeometry args={[0.15, 0.26, 8, SEG_SMALL]} />
        <Satin color={palette.primaryStrong} />
      </mesh>
    </group>
  );
}

/** Đầu son vát: trụ có mặt trên cắt chéo (dịch các đỉnh phía trên theo trục x). */
function useBevelledBullet(radius: number, height: number, slope: number) {
  const geometry = useMemo(() => {
    const g = new CylinderGeometry(radius, radius, height, SEG_SMALL);
    const pos = g.attributes.position!;
    const top = height / 2;
    for (let i = 0; i < pos.count; i++) {
      if (pos.getY(i) > top - 1e-6) pos.setY(i, top - (pos.getX(i) + radius) * slope);
    }
    pos.needsUpdate = true;
    g.computeVertexNormals();
    return g;
  }, [radius, height, slope]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return geometry;
}

/** Thỏi son: vỏ ngọc trai, vòng kim loại, đầu son vát. */
export function Lipstick({ palette, ...group }: ModelProps) {
  const bullet = useBevelledBullet(0.2, 0.6, 0.55);
  return (
    <group {...group}>
      <mesh position={[0, -0.45, 0]}>
        <cylinderGeometry args={[0.3, 0.3, 0.7, SEG]} />
        <Pearl color={palette.card} />
      </mesh>
      <mesh position={[0, -0.08, 0]}>
        <cylinderGeometry args={[0.315, 0.315, 0.06, SEG]} />
        <Pearl color={palette.accent} metal={0.6} />
      </mesh>
      <mesh position={[0, 0.08, 0]}>
        <cylinderGeometry args={[0.24, 0.24, 0.28, SEG]} />
        <Pearl color={palette.secondary} metal={0.5} />
      </mesh>
      <mesh position={[0, 0.5, 0]} geometry={bullet}>
        <Satin color={palette.primaryStrong} />
      </mesh>
    </group>
  );
}

/** Chai nước hoa: hộp bo tròn thuỷ tinh, dung dịch tím, nắp cầu ngọc trai. */
export function PerfumeBottle({ palette, ...group }: ModelProps) {
  return (
    <group {...group}>
      <RoundedBox args={[1.1, 1.2, 0.56]} radius={0.16} smoothness={4}>
        <Glass tint={palette.border} />
      </RoundedBox>
      <RoundedBox args={[0.88, 0.78, 0.38]} radius={0.1} smoothness={3} position={[0, -0.16, 0]}>
        <Satin color={palette.accent} />
      </RoundedBox>
      <mesh position={[0, 0.68, 0]}>
        <cylinderGeometry args={[0.12, 0.14, 0.16, SEG_SMALL]} />
        <Pearl color={palette.accent} metal={0.6} />
      </mesh>
      <mesh position={[0, 0.98, 0]}>
        <sphereGeometry args={[0.29, SEG, 24]} />
        <Pearl color={palette.primary} />
      </mesh>
    </group>
  );
}
