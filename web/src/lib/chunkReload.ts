/**
 * Sau một lần deploy, tab đang mở (hoặc HTML cũ từ cache) có thể xin chunk lazy đã bị xoá (`/assets/X-<hash cũ>.js`):
 * Vite phát `vite:preloadError`. Tải lại trang một lần để lấy index.html mới; nếu vừa tải lại mà vẫn lỗi thì không
 * lặp nữa, để lỗi đi tiếp tới ErrorBoundary (nút "Tải lại").
 */
const KEY = 'gs:preload-reload-at';
/** Trong khoảng này sau một lần tự tải lại thì không tự tải lại nữa (tránh vòng lặp khi chunk lỗi thật). */
const RELOAD_WINDOW_MS = 60_000;

export function reloadOnceForPreloadError(storage: Storage | undefined, reload: () => void, now = Date.now()): boolean {
  try {
    if (!storage) return false;
    const last = Number(storage.getItem(KEY) ?? 0);
    if (last && now - last < RELOAD_WINDOW_MS) return false;
    storage.setItem(KEY, String(now));
  } catch {
    // sessionStorage bị chặn: không đánh dấu được -> không tự tải lại (tránh lặp vô hạn).
    return false;
  }
  reload();
  return true;
}

function sessionStore(): Storage | undefined {
  try {
    return window.sessionStorage;
  } catch {
    return undefined;
  }
}

export function installPreloadErrorReload(
  target: EventTarget = window,
  storage: Storage | undefined = sessionStore(),
  reload: () => void = () => window.location.reload(),
): void {
  target.addEventListener('vite:preloadError', (event) => {
    if (reloadOnceForPreloadError(storage, reload)) event.preventDefault();
  });
}
