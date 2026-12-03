import { lazy, Suspense, useState } from 'react';
import { BottleArt } from './BottleArt';
import { SceneErrorBoundary } from './SceneErrorBoundary';
import { useFirstInteraction } from '../lib/useFirstInteraction';
import { useMediaQuery } from '../lib/useMediaQuery';
import { MOBILE_QUERY, useCanRender3D } from '../three/useCanRender3D';

const MiniBottle = lazy(() => import('../three/MiniBottle'));

/** Hình cho tủ đồ trống: chai serum 3D nhỏ; hình chai tĩnh cùng kích thước khi đang tải / không có WebGL. */
export function EmptyShelfArt() {
  const { enabled, dpr, animate } = useCanRender3D();
  // Mobile: chỉ tải chunk three.js sau tương tác đầu tiên (như hero ở Landing).
  const interacted = useFirstInteraction(useMediaQuery(MOBILE_QUERY));
  const [ready, setReady] = useState(false);

  return (
    <div className="relative size-28 overflow-hidden rounded-2xl">
      {enabled && interacted && (
        <SceneErrorBoundary>
          <Suspense fallback={null}>
            <MiniBottle dpr={dpr} animate={animate} onReady={() => setReady(true)} />
          </Suspense>
        </SceneErrorBoundary>
      )}
      {!ready && (
        <div className="absolute inset-0" aria-hidden="true">
          <BottleArt label="" />
        </div>
      )}
    </div>
  );
}
