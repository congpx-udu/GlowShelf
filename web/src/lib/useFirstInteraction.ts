import { useEffect, useState } from 'react';

const EVENTS = ['pointerdown', 'touchstart', 'keydown', 'wheel', 'scroll'] as const;

/**
 * true sau tương tác đầu tiên của người dùng (chạm, cuộn, phím, chuột). `active = false` -> luôn true.
 * Dùng để hoãn phần nặng không thiết yếu (chunk three.js ~245 kB gzip) trên mobile tới khi người dùng thật sự tương tác:
 * first load nhẹ, không chặn main thread (Lighthouse mobile TBT), tiết kiệm dữ liệu/pin. Ảnh tĩnh hiện ngay từ đầu.
 */
export function useFirstInteraction(active = true): boolean {
  const [interacted, setInteracted] = useState(false);
  useEffect(() => {
    if (!active || interacted) return;
    const done = () => setInteracted(true);
    const opts: AddEventListenerOptions = { passive: true, capture: true, once: true };
    for (const e of EVENTS) window.addEventListener(e, done, opts);
    return () => {
      for (const e of EVENTS) window.removeEventListener(e, done, opts);
    };
  }, [active, interacted]);
  return !active || interacted;
}
