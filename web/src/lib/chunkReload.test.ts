import { describe, expect, it, vi } from 'vitest';
import { installPreloadErrorReload, reloadOnceForPreloadError } from './chunkReload';

function memoryStorage(): Storage {
  const m = new Map<string, string>();
  return {
    get length() {
      return m.size;
    },
    clear: () => m.clear(),
    getItem: (k) => m.get(k) ?? null,
    key: (i) => [...m.keys()][i] ?? null,
    removeItem: (k) => void m.delete(k),
    setItem: (k, v) => void m.set(k, String(v)),
  };
}

describe('reloadOnceForPreloadError', () => {
  it('lần đầu tải lại, lần thứ hai ngay sau đó thì không (tránh vòng lặp)', () => {
    const storage = memoryStorage();
    const reload = vi.fn();
    expect(reloadOnceForPreloadError(storage, reload, 1_000)).toBe(true);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(reloadOnceForPreloadError(storage, reload, 5_000)).toBe(false);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('cho tải lại tiếp sau khi đã qua khoảng chờ (bản deploy mới khác)', () => {
    const storage = memoryStorage();
    const reload = vi.fn();
    reloadOnceForPreloadError(storage, reload, 1_000);
    expect(reloadOnceForPreloadError(storage, reload, 1_000 + 10 * 60_000)).toBe(true);
    expect(reload).toHaveBeenCalledTimes(2);
  });

  it('sessionStorage không dùng được -> không tải lại (để ErrorBoundary hiện nút)', () => {
    const broken = memoryStorage();
    broken.getItem = () => {
      throw new Error('SecurityError');
    };
    const reload = vi.fn();
    expect(reloadOnceForPreloadError(broken, reload, 1)).toBe(false);
    expect(reload).not.toHaveBeenCalled();
  });
});

describe('installPreloadErrorReload', () => {
  it('bắt vite:preloadError, chặn lỗi mặc định và tải lại một lần', () => {
    const reload = vi.fn();
    const storage = memoryStorage();
    const target = new EventTarget();
    installPreloadErrorReload(target, storage, reload);
    const e1 = new Event('vite:preloadError', { cancelable: true });
    target.dispatchEvent(e1);
    expect(e1.defaultPrevented).toBe(true);
    const e2 = new Event('vite:preloadError', { cancelable: true });
    target.dispatchEvent(e2);
    expect(e2.defaultPrevented).toBe(false);
    expect(reload).toHaveBeenCalledTimes(1);
  });
});
