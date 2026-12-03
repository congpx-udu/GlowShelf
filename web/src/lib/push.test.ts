import { afterEach, describe, expect, it, vi } from 'vitest';
import { enablePush, PushNotReadyError, SW_READY_TIMEOUT_MS } from './push';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  delete (navigator as any).serviceWorker;
});

describe('enablePush', () => {
  it('returns unsupported without serviceWorker', async () => {
    // jsdom không có navigator.serviceWorker / PushManager.
    expect('serviceWorker' in navigator).toBe(false);
    await expect(enablePush()).resolves.toBe('unsupported');
  });

  it('W8: service worker không bao giờ sẵn sàng -> lỗi "Trình duyệt chưa sẵn sàng" sau ~10s (không treo)', async () => {
    vi.useFakeTimers();
    vi.stubEnv('VITE_VAPID_PUBLIC_KEY', 'BAAA');
    vi.stubGlobal('PushManager', function PushManager() {});
    vi.stubGlobal('Notification', { requestPermission: vi.fn(async () => 'granted') });
    Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: { ready: new Promise(() => {}) } });
    const p = enablePush();
    const assertion = expect(p).rejects.toBeInstanceOf(PushNotReadyError);
    await vi.advanceTimersByTimeAsync(SW_READY_TIMEOUT_MS + 1);
    await assertion;
    await expect(p).rejects.toThrow('Trình duyệt chưa sẵn sàng');
  });
});
