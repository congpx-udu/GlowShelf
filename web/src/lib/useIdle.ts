import { useEffect, useState } from 'react';

/** true sau khi trình duyệt rảnh (requestIdleCallback; Safari không có -> setTimeout). Dùng để tải phần nặng sau first paint. */
export function useIdle(timeout = 1500): boolean {
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(() => setIdle(true), { timeout });
      return () => window.cancelIdleCallback(id);
    }
    const t = window.setTimeout(() => setIdle(true), 200);
    return () => window.clearTimeout(t);
  }, [timeout]);
  return idle;
}
