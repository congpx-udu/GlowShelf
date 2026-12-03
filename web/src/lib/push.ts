import { api } from './api';

export type PushResult = 'granted' | 'denied' | 'unsupported';

export const IOS_INSTALL_HINT =
  'Trên iPhone/iPad, hãy mở GlowShelf trong Safari, bấm nút Chia sẻ rồi chọn "Thêm vào màn hình chính", sau đó mở app từ màn hình chính để bật thông báo.';

function isIos(): boolean {
  const ua = navigator.userAgent;
  return /iPad|iPhone|iPod/.test(ua) || (ua.includes('Macintosh') && navigator.maxTouchPoints > 1);
}

function isStandalone(): boolean {
  const nav = navigator as Navigator & { standalone?: boolean };
  return nav.standalone === true || window.matchMedia?.('(display-mode: standalone)').matches === true;
}

/** iOS chỉ cho Web Push khi app đã được thêm vào màn hình chính. */
export function needsIosInstall(): boolean {
  return isIos() && !isStandalone();
}

export function isPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window &&
    !needsIosInstall()
  );
}

function urlBase64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const padded = (base64 + '='.repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(padded);
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

/** Chờ service worker tối đa chừng này; quá hạn thì báo lỗi thay vì treo nút mãi (SW đăng ký lỗi, dev, trình duyệt lạ). */
export const SW_READY_TIMEOUT_MS = 10_000;

export class PushNotReadyError extends Error {
  constructor() {
    super('Trình duyệt chưa sẵn sàng. Vui lòng tải lại trang rồi thử lại.');
    this.name = 'PushNotReadyError';
  }
}

function serviceWorkerReady(): Promise<ServiceWorkerRegistration> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new PushNotReadyError()), SW_READY_TIMEOUT_MS);
  });
  return Promise.race([navigator.serviceWorker.ready, timeout]).finally(() => clearTimeout(timer));
}

/** Subscription push của CHÍNH thiết bị/trình duyệt này (null nếu chưa đăng ký hoặc không hỗ trợ). */
export async function getDeviceSubscription(): Promise<PushSubscription | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return null;
  const reg = await navigator.serviceWorker.getRegistration();
  return (await reg?.pushManager?.getSubscription()) ?? null;
}

export async function enablePush(): Promise<PushResult> {
  const key = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined;
  if (!isPushSupported() || !key) return 'unsupported';

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return 'denied';

  const reg = await serviceWorkerReady();
  const sub =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(key) }));
  const { endpoint, keys } = sub.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } };
  await api('/api/push/subscribe', { method: 'POST', json: { endpoint, keys } });
  return 'granted';
}

/** Huỷ đăng ký push trên thiết bị này và trên server (chỉ endpoint của thiết bị này; thiết bị khác giữ nguyên). */
export async function disablePush(): Promise<void> {
  const sub = await getDeviceSubscription();
  if (!sub) return;
  const { endpoint } = sub;
  await sub.unsubscribe();
  await api('/api/push/unsubscribe', { method: 'POST', json: { endpoint } });
}
