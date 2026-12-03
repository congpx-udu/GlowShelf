import { lazy, Suspense, useState } from 'react';
import { PackageOpen } from 'lucide-react';
import { SceneErrorBoundary } from './SceneErrorBoundary';
import { useCanRender3D } from '../three/useCanRender3D';

const MiniBottle = lazy(() => import('../three/MiniBottle'));

/** Hình cho tủ đồ trống: chai serum 3D nhỏ; icon tĩnh cùng kích thước khi đang tải / không có WebGL. */
export function EmptyShelfArt() {
  const { enabled, dpr, animate } = useCanRender3D();
  const [ready, setReady] = useState(false);

  return (
    <div className="relative size-24 overflow-hidden rounded-lg">
      {enabled && (
        <SceneErrorBoundary>
          <Suspense fallback={null}>
            <MiniBottle dpr={dpr} animate={animate} onReady={() => setReady(true)} />
          </Suspense>
        </SceneErrorBoundary>
      )}
      {!ready && (
        <div className="absolute inset-0 grid place-items-center bg-card">
          <PackageOpen aria-hidden="true" className="size-12 text-muted-foreground" />
        </div>
      )}
    </div>
  );
}
